<?php

use Illuminate\Support\Facades\Route;
use Pterodactyl\Http\Controllers\Admin\CometThemeController;

/*
|--------------------------------------------------------------------------
| Comet Nodes Admin Branding & Favicon Routes (/admin/comet)
|--------------------------------------------------------------------------
| Included from routes/admin.php
*/
Route::group(['prefix' => 'comet'], function () {
    Route::get('/', [CometThemeController::class, 'index'])->name('admin.comet');
    Route::post('/', [CometThemeController::class, 'update'])->name('admin.comet.update');
    Route::post('/cloudflare-test', [CometThemeController::class, 'testCloudflare'])->name('admin.comet.cf.test');
    Route::post('/reset', [CometThemeController::class, 'reset'])->name('admin.comet.reset');
});
