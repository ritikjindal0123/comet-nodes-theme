# Comet Nodes — Pterodactyl Auth Landing Page

## Included Design & Flows
- **1-Second Comet Loading Screen** transitioning cleanly into the auth landing page.
- **Sign In**: Email or Username + Password, 2FA ready, Forgot Password flow.
- **OAuth Login**: **Continue with Google** & **Continue with Discord**.
- **Sign Up (3-Step Verification Flow)**:
  1. **Credentials**: Email + Password + Confirm Password
  2. **Email Verification**: 6-digit verification code + resend timer
  3. **Pterodactyl Profile Setup**: First Name (`name_first`), Last Name (`name_last`), and Username (`username` validated for `[a-zA-Z0-9._-]`)

## Pterodactyl Implementation Notes
1. **Styling & Sign In / Forgot Password**:
   - Can be applied directly to Pterodactyl's frontend React components (`resources/scripts/components/auth/LoginContainer.tsx`, `ForgotPasswordContainer.tsx`, `LoginCheckpointContainer.tsx`) along with `comet-auth.css`.
2. **Sign Up, Email Verification, Google & Discord OAuth**:
   - Standard Pterodactyl v1.x does **not** include self-registration or OAuth out of the box.
   - When you are ready to wire this up on your panel server, we will add:
     - `laravel/socialite` + `socialiteproviders/discord` for `/auth/google` and `/auth/discord`
     - Custom `RegisterController` + `MustVerifyEmail` / OTP verification table to collect `email` + `password` first, verify email, and then save `name_first`, `name_last`, and `username` into Pterodactyl's `users` table.
