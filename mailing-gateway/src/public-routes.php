<?php
declare(strict_types=1);

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Slim\Routing\RouteCollectorProxy;

$app->group('/api/mailings/public', function (RouteCollectorProxy $routes) use ($db, $tokenPath) {
    $routes->get('/image/'.$tokenPath, function (Request $request, Response $response, array $args) use ($db) {
        $image = query($db, 'SELECT mime, content FROM images WHERE token=?', [$args['token']])->fetch();
        if (!$image) {
            return $response->withStatus(404);
        }
        $response->getBody()->write($image['content']);
        return $response->withHeader('Content-Type', $image['mime'])
            ->withHeader('Cache-Control', 'public, max-age=31536000, immutable')
            ->withHeader('X-Content-Type-Options', 'nosniff');
    });

    $routes->get('/open/'.$tokenPath, function (Request $request, Response $response, array $args) use ($db) {
        $record = query($db, "INSERT INTO events(token,type) SELECT token,'open' FROM recipients WHERE token=?", [$args['token']]);
        if (!$record->rowCount()) {
            return $response->withStatus(404);
        }
        $response->getBody()->write(base64_decode('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'));
        return $response->withHeader('Content-Type', 'image/gif')->withHeader('Cache-Control', 'no-store');
    });

    $routes->get('/click/'.$tokenPath.'/{link:[1-9][0-9]*}', function (Request $request, Response $response, array $args) use ($db) {
        $params = [$args['token'], $args['link']];
        $url = query($db, 'SELECT url FROM links WHERE token=? AND link_id=?', $params)->fetchColumn();
        if (!$url) {
            return $response->withStatus(404);
        }
        query($db, "INSERT INTO events(token,type,link_id) VALUES (?,'click',?)", $params);
        return $response->withStatus(302)->withHeader('Location', $url)
            ->withHeader('Cache-Control', 'no-store')->withHeader('Referrer-Policy', 'no-referrer');
    });

    $routes->map(['GET', 'POST'], '/unsubscribe/'.$tokenPath, function (Request $request, Response $response, array $args) use ($db) {
        $params = [$args['token']];
        if (!query($db, 'SELECT 1 FROM recipients WHERE token=?', $params)->fetchColumn()) {
            return $response->withStatus(404);
        }
        $response = $response->withHeader('Cache-Control', 'no-store')->withHeader('Referrer-Policy', 'no-referrer');
        if ($request->getMethod() === 'POST') {
            query($db, "INSERT INTO events(token,type) VALUES (?,'unsubscribe') ON CONFLICT DO NOTHING", $params);
            $response->getBody()->write('Запрос на отписку принят.');
            return $response->withHeader('Content-Type', 'text/plain; charset=utf-8');
        }
        $response->getBody()->write('<!doctype html><html lang="ru"><meta charset="utf-8"><title>Отписка</title><p>Отписаться от рассылок этой компании?</p><form method="post"><button>Отписаться</button></form></html>');
        return $response->withHeader('Content-Type', 'text/html; charset=utf-8')
            ->withHeader('Content-Security-Policy', "default-src 'none'; form-action 'self'; frame-ancestors 'none'");
    });
});
