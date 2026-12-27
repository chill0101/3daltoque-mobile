# Especificación consolidada: Entrega completa Mobile 3DAltoque

- **Stack:** Expo 53, React Native 0.79, TypeScript, `expo-secure-store`.
- **Design system:** `src/design-system/` (`tokens.native.ts`, `primitives.tsx`, `index.ts`) sincronizado desde `docs-hidden-vigente/docs/design-system/mobile/`.
- **Autenticación y API:** Cliente Better Auth Bearer (`set-auth-token` + `SecureStore`), `Authorization: Bearer` e `Idempotency-Key`, `ContextSwitcher` Cliente/Maker.
- **Pantallas (`MOB-*`):** `MOB-AUTH-01`, `MOB-HOME-01`, `MOB-REQ-01`, `MOB-ORD-01`, `MOB-CHAT-01`, `MOB-NOT-01`, `MOB-MK-01`.
- **Verificación:** `npm run typecheck`, `npm test` y `npm run test:pnf004` (paridad Bearer contra FastAPI real).
