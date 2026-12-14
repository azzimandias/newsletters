<?php
declare(strict_types=1);

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Http\Server\RequestHandlerInterface;
use Slim\Routing\RouteCollectorProxy;

$sync = $app->group('/sync/v1', function (RouteCollectorProxy $routes) use ($db, $tokenPath) {
    $routes->put('/images/'.$tokenPath, function (Request $request, Response $response, array $args) use ($db) {
        $limit = 15 * 1024 * 1024;
        $bytes = $request->getBody()->read($limit + 1);
        if (strlen($bytes) > $limit) {
            return $response->withStatus(413);
        }
        $mime = $bytes === '' ? null : (@getimagesizefromstring($bytes)['mime'] ?? null);
        if (!in_array($mime, ['image/jpeg', 'image/png'], true)) {
            return $response->withStatus(415);
        }
        $digest = hash('sha256', $bytes);
        $insert = $db->prepare('INSERT INTO images VALUES (?,?,?,?) ON CONFLICT(token) DO NOTHING');
        $insert->bindValue(1, $args['token']);
        $insert->bindValue(2, $mime);
        $insert->bindValue(3, $digest);
        $insert->bindValue(4, $bytes, PDO::PARAM_LOB);
        $insert->execute();
        $stored = query($db, 'SELECT digest FROM images WHERE token=?', [$args['token']])->fetchColumn();
        return $response->withStatus($stored === $digest ? 204 : 409);
    });

    $routes->put('/recipients/'.$tokenPath, function (Request $request, Response $response, array $args) use ($db) {
        $json = $request->getBody()->read(1048577);
        if (strlen($json) > 1048576) {
            return $response->withStatus(413);
        }
        $manifest = json_decode($json);
        if (!is_array($manifest->links ?? null)) {
            return $response->withStatus(422);
        }
        foreach ($manifest->links as $link) {
            if (!is_int($link->id ?? null) || $link->id < 1 || !is_string($link->url ?? null)
                || !preg_match('~^https?://~i', $link->url) || !filter_var($link->url, FILTER_VALIDATE_URL)) {
                return $response->withStatus(422);
            }
        }

        $db->beginTransaction();
        try {
            query($db, 'INSERT INTO recipients(token) VALUES (?) ON CONFLICT DO NOTHING', [$args['token']]);
            foreach ($manifest->links as $link) {
                $params = [$args['token'], $link->id];
                query($db, 'INSERT INTO links VALUES (?,?,?) ON CONFLICT DO NOTHING', [...$params, $link->url]);
                $stored = query($db, 'SELECT url FROM links WHERE token=? AND link_id=?', $params)->fetchColumn();
                if ($stored !== $link->url) {
                    $db->rollBack();
                    return $response->withStatus(409);
                }
            }
            $db->commit();
        } catch (Throwable $e) {
            $db->rollBack();
            throw $e;
        }
        return $response->withStatus(204);
    });

    $routes->get('/events', function (Request $request, Response $response) use ($db) {
        $after = filter_var($request->getQueryParams()['after'] ?? '0', FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);
        if ($after === false) {
            return $response->withStatus(400);
        }
        $events = query($db, 'SELECT id,token,type,link_id,created_at FROM events WHERE id>? ORDER BY id LIMIT 250', [$after])->fetchAll();
        $response->getBody()->write(json_encode(['events' => $events], JSON_THROW_ON_ERROR));
        return $response->withHeader('Content-Type', 'application/json')->withHeader('Cache-Control', 'no-store');
    });
});

$sync->add(function (Request $request, RequestHandlerInterface $handler) use ($secret, $app) {
    if (!hash_equals('Bearer '.$secret, $request->getHeaderLine('Authorization'))) {
        return $app->getResponseFactory()->createResponse(401)->withHeader('WWW-Authenticate', 'Bearer');
    }
    return $handler->handle($request);
});
