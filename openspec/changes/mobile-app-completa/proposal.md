# Propuesta: App mobile Expo/React Native y paridad PNF-004

## Alcance
- Inicialización Expo + React Native + TypeScript reutilizando `docs/design-system/mobile/`.
- Cliente Better Auth Bearer (`set-auth-token` + `expo-secure-store`) y cliente API con `Idempotency-Key`.
- `ContextSwitcher` Cliente/Maker y vistas `MOB-AUTH-01`, `MOB-HOME-01`, `MOB-REQ-01`, `MOB-ORD-01`, `MOB-CHAT-01`, `MOB-NOT-01`, `MOB-MK-01` con `testID`.
- Suite `tests/pnf004-paridad.test.mjs` para verificar paridad de contrato contra FastAPI con Bearer.
