<?php

use Illuminate\Support\Facades\Route;
use Pterodactyl\Http\Controllers\Api\Client\Servers\CometMinecraftController;
use Pterodactyl\Http\Controllers\Api\Client\Servers\CometSubdomainController;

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
    Route::post('/worlds/create', [CometMinecraftController::class, 'createWorld']);
    Route::post('/worlds/activate', [CometMinecraftController::class, 'activateWorld']);
    Route::post('/worlds/configure', [CometMinecraftController::class, 'configureWorld']);
    Route::post('/worlds/backup', [CometMinecraftController::class, 'backupWorld']);
    Route::post('/worlds/delete', [CometMinecraftController::class, 'deleteWorld']);

    // Server Plugins + Real Modrinth Installer (Minecraft Eggs only)
    Route::get('/plugins/installed', [CometMinecraftController::class, 'installedPlugins']);
    Route::post('/plugins/toggle', [CometMinecraftController::class, 'togglePlugin']);
    Route::post('/plugins/delete', [CometMinecraftController::class, 'deletePlugin']);
    Route::get('/plugins/browse', [CometMinecraftController::class, 'browsePlugins']);
    Route::post('/plugins/install', [CometMinecraftController::class, 'installPlugin']);

    // Unified Minecraft Items: Mods, Modpacks, Addons (Datapacks / Resource Packs / Bedrock)
    Route::get('/items/installed', [CometMinecraftController::class, 'installedItems']);
    Route::post('/items/toggle', [CometMinecraftController::class, 'toggleItem']);
    Route::post('/items/delete', [CometMinecraftController::class, 'deleteItem']);
    Route::get('/items/browse', [CometMinecraftController::class, 'browseItems']);
    Route::post('/items/install', [CometMinecraftController::class, 'installItem']);

    // Minecraft Server Versions Installer (Paper, Purpur, Vanilla, Fabric, Velocity)
    Route::get('/versions', [CometMinecraftController::class, 'versions']);
    Route::post('/versions/install', [CometMinecraftController::class, 'installVersion']);

    // Server Properties Quick Editor (Minecraft server.properties)
    Route::get('/properties', [CometMinecraftController::class, 'getProperties']);
    Route::post('/properties', [CometMinecraftController::class, 'saveProperties']);

    // Server Icon (Minecraft server-icon.png)
    Route::get('/icon', [CometMinecraftController::class, 'getIcon']);
    Route::post('/icon', [CometMinecraftController::class, 'saveIcon']);
    Route::delete('/icon', [CometMinecraftController::class, 'deleteIcon']);

    // Subdomain Manager (All servers — Cloudflare A/CNAME + automatic Game SRV)
    Route::get('/subdomains', [CometSubdomainController::class, 'index']);
    Route::get('/subdomains/check', [CometSubdomainController::class, 'check']);
    Route::post('/subdomains', [CometSubdomainController::class, 'store']);
    Route::delete('/subdomains/{recordId}', [CometSubdomainController::class, 'destroy']);
});
