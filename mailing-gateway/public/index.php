<?php
declare(strict_types=1);

use Slim\Factory\AppFactory;

require dirname(__DIR__).'/vendor/autoload.php';
require dirname(__DIR__).'/src/database.php';

$secret = getenv('ERP_SYNC_KEY');
if (!is_string($secret) || strlen($secret) < 32) {
    http_response_code(503);
    exit;
}
$db = openDatabase(getenv('SQLITE_PATH') ?: dirname(__DIR__).'/data/gateway.sqlite');
$app = AppFactory::create();
$tokenPath = '{token:[a-zA-Z0-9]{64}}';
require dirname(__DIR__).'/src/public-routes.php';
require dirname(__DIR__).'/src/sync-routes.php';
$app->addRoutingMiddleware();
$app->addErrorMiddleware(false, true, false);
$app->run();
