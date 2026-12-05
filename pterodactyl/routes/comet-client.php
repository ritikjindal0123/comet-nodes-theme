<?php

use Illuminate\Support\Facades\Route;
use Pterodactyl\Http\Controllers\Api\Client\Servers\CometMinecraftController;

/*
|--------------------------------------------------------------------------
| Comet Nodes Client API Extensions (/api/client/servers/{server}/comet)
|--------------------------------------------------------------------------
| Included inside the /servers/{server} authenticated route group in routes/api-client.php
*/
Route::group(['prefix' => 'comet'], function () {
    Route::get('/status', [CometMinecraftController::class, 'status']);

    // Server Players (Minecraft Eggs only)
    Route::get('/players', [CometMinecraftController::class, 'players']);
    Route::post('/players/action', [CometMinecraftController::class, 'playerAction']);

    // Server Worlds (Minecraft Eggs only)
    Route::get('/worlds', [CometMinecraftController::class, 'worlds']);
    Route::post('/worlds/configure', [CometMinecraftController::class, 'configureWorld']);
    Route::post('/worlds/backup', [CometMinecraftController::class, 'backupWorld']);
    Route::post('/worlds/delete', [CometMinecraftController::class, 'deleteWorld']);

    // Server Plugins + Real Modrinth Installer (Minecraft Eggs only)
    Route::get('/plugins/installed', [CometMinecraftController::class, 'installedPlugins']);
    Route::post('/plugins/toggle', [CometMinecraftController::class, 'togglePlugin']);
    Route::post('/plugins/delete', [CometMinecraftController::class, 'deletePlugin']);
    Route::get('/plugins/browse', [CometMinecraftController::class, 'browsePlugins']);
    Route::post('/plugins/install', [CometMinecraftController::class, 'installPlugin']);
});
