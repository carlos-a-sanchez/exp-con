# user-auth Specification

## Purpose

Defines how users authenticate with the Expense Control app and how their identity isolates their data, so every later feature can rely on a verified per-user `uid`.

## Requirements

### Requirement: Unauthenticated users are redirected to login
The system SHALL redirect any unauthenticated user who opens an app route other than the login page to the login page.

#### Scenario: Protected route while signed out
- **GIVEN** an unauthenticated user
- **WHEN** they open `/dashboard`, `/cards`, `/budgets` or any unknown app route
- **THEN** they are redirected to `/login`

#### Scenario: Return to intended route after sign-in
- **GIVEN** an unauthenticated user was redirected to `/login` from `/budgets`
- **WHEN** they sign in successfully
- **THEN** they land on `/budgets`

#### Scenario: Authenticated user opens login page
- **GIVEN** an authenticated user
- **WHEN** they open `/login`
- **THEN** they are redirected to the Dashboard

#### Scenario: Session restoration on page load
- **GIVEN** a previously signed-in user reloads the app
- **WHEN** the authentication state has not yet resolved
- **THEN** the app shows a loading state and does not redirect to `/login` until the state resolves as signed out

### Requirement: Email and password sign-in
The system SHALL let a user create an account and sign in with email and password.

#### Scenario: Successful email sign-in
- **GIVEN** a registered user on the login page
- **WHEN** they submit valid email and password
- **THEN** they land on the Dashboard

#### Scenario: Account registration
- **GIVEN** a visitor on the login page choosing to register
- **WHEN** they submit a new valid email and a password meeting the minimum length
- **THEN** an account is created and they land on the Dashboard

#### Scenario: Invalid credentials
- **GIVEN** a user on the login page
- **WHEN** they submit a wrong password or unknown email
- **THEN** a clear error message is shown and they remain on the login page

#### Scenario: Invalid form input
- **GIVEN** a user on the login page
- **WHEN** they submit an empty or malformed email, or an empty password
- **THEN** inline validation errors are shown and no sign-in request is made

### Requirement: Google sign-in
The system SHALL let a user sign in with a Google account.

#### Scenario: Successful Google sign-in
- **GIVEN** a user on the login page
- **WHEN** they choose "Sign in with Google" and complete the Google flow
- **THEN** they land on the Dashboard

#### Scenario: Google flow cancelled
- **GIVEN** a user on the login page
- **WHEN** they close the Google popup without completing it
- **THEN** they remain on the login page and no error is shown as a failure

### Requirement: Sign-out
The system SHALL let an authenticated user sign out from the app shell and SHALL clear their session.

#### Scenario: Sign-out
- **GIVEN** an authenticated user
- **WHEN** they choose Sign out
- **THEN** they are redirected to `/login` and opening a protected route redirects back to `/login`

### Requirement: Data paths are scoped to the authenticated uid
The system SHALL scope all per-user data paths to `users/{uid}` of the authenticated user and SHALL expose that uid to features through a single current-user source.

#### Scenario: Data path after sign-in
- **GIVEN** a user with uid `abc123` has signed in
- **WHEN** any feature builds a user data path
- **THEN** the path is rooted at `users/abc123`

#### Scenario: Path helper without a user
- **GIVEN** no user is signed in
- **WHEN** a feature requests a user data path
- **THEN** the request fails with an explicit error instead of producing a path

### Requirement: Owner-only baseline security rules
The system MUST enforce, in Firestore and Cloud Storage security rules, that only the authenticated owner can read or write documents and files under `users/{userId}`, and MUST deny all other paths.

#### Scenario: Owner accesses own data
- **GIVEN** a user authenticated as `userA`
- **WHEN** they read or write a document under `users/userA/...` or a file under `users/userA/receipts/...`
- **THEN** the operation is allowed

#### Scenario: Unauthorized access to another user's data
- **GIVEN** a user authenticated as `userA`
- **WHEN** they read or write a document under `users/userB/...` or a file under `users/userB/receipts/...`
- **THEN** the operation is denied

#### Scenario: Unauthenticated access
- **GIVEN** no authenticated user
- **WHEN** a client reads or writes any document or file under `users/{userId}`
- **THEN** the operation is denied

#### Scenario: Unknown paths denied
- **GIVEN** an authenticated user
- **WHEN** they read or write a Firestore path outside `users/{userId}`
- **THEN** the operation is denied
