# apps/mobile (reserved: future)

Expo / React Native app. **Not part of the current build plan.** See [Stage E → Future M](../../docs/implementation/stage-e-delivery-and-future.md).

When it starts, it will:

- reuse `@hrms/app-core`, `@hrms/domain`, `@hrms/data-access`, `@hrms/adapter-mock`, `@hrms/adapter-rest`, `@hrms/mock-data`, `@hrms/validation` and `@hrms/ui-tokens` unchanged
- add `@hrms/ui-native`, an AsyncStorage `StorageDriver` and SecureStore refresh tokens
- offer the same **Demo / Live** choice on its login screen (doc 11)

Do not add a `package.json` here until then. pnpm ignores this folder until it has one.
