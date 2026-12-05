# Egg-Configurable Server Card Banners (Pterodactyl v1)

To make each server card banner editable from **Admin → Nests → [Nest] → [Egg] → Settings**:

1. **Migration (`database/migrations/xxxx_add_banner_to_eggs_table.php`):**
   - Add a nullable `banner` string column (`2048` chars) to `eggs`.
2. **Model & Request (`app/Models/Egg.php`, `app/Http/Requests/Admin/Egg/EggFormRequest.php`):**
   - Add `'banner'` to `$fillable` and validate `'banner' => 'nullable|string|max:2048'`.
3. **Admin Egg Settings View (`resources/views/admin/eggs/view.blade.php`):**
   - Add a `Banner Image URL` `<input type="text" name="banner" value="{{ $egg->banner }}" />` inside the Egg configuration form.
4. **API Transformer (`app/Transformers/Api/Client/ServerTransformer.php`):**
   - Include `'egg_banner' => $server->egg->banner ?? null` and `'egg_name' => $server->egg->name` in the returned server attributes so the React `ServerRow` card renders the banner automatically.
