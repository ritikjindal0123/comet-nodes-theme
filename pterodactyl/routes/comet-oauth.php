<?php

use Illuminate\Support\Facades\Route;
use Pterodactyl\Http\Controllers\Auth\CometOAuthController;

/*
|--------------------------------------------------------------------------
| Comet Nodes Google & Discord OAuth2 Routes (/comet-oauth/*)
|--------------------------------------------------------------------------
| Included cleanly at top of routes/base.php before SPA fallback.
*/
Route::group(['prefix' => 'comet-oauth', 'middleware' => ['web']], function () {
    Route::get('/account', [CometOAuthController::class, 'accountStatus'])
        ->middleware('auth')
        ->name('comet.oauth.account');

    Route::post('/{provider}/unlink', [CometOAuthController::class, 'unlink'])
        ->where('provider', 'google|discord')
        ->middleware('auth')
        ->name('comet.oauth.unlink');

    Route::post('/register/send-code', [CometOAuthController::class, 'sendRegistrationCode'])
        ->name('comet.register.send');

    Route::post('/register/verify-code', [CometOAuthController::class, 'verifyRegistrationCode'])
        ->name('comet.register.verify');

    Route::post('/register/complete', [CometOAuthController::class, 'completeRegistration'])
        ->name('comet.register.complete');

    Route::get('/{provider}/redirect', [CometOAuthController::class, 'redirect'])
        ->where('provider', 'google|discord')
        ->name('comet.oauth.redirect');

    Route::get('/{provider}/callback', [CometOAuthController::class, 'callback'])
        ->where('provider', 'google|discord')
        ->name('comet.oauth.callback');
});

/*
|--------------------------------------------------------------------------
| Dedicated Standalone Feature Pages (/mods, /plugins, /worlds, etc.)
|--------------------------------------------------------------------------
*/
Route::middleware(['web', 'auth'])->group(function () {
    foreach (['players', 'versions', 'plugins', 'mods', 'modpacks', 'worlds', 'addons', 'properties'] as $cometFeature) {
        Route::get('/' . $cometFeature, [\Pterodactyl\Http\Controllers\Base\IndexController::class, 'index'])
            ->name('comet.feature.' . $cometFeature);
    }
});
