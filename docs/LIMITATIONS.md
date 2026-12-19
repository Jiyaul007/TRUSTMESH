# TRUSTMESH Technical Limitations & Honest Scope

TRUSTMESH is a functional, competition-grade security testing and deterministic policy enforcement platform, not a claim of universal AI safety.

---

## 1. Scope & Technical Boundaries

1. **Deterministic Agent Simulator:**
   - The default agent adapter is a local deterministic simulator designed for offline, zero-cost, competition-grade reproducibility. While an optional LLM adapter interface is structured, testing against non-deterministic commercial models introduces probabilistic output variations across runs.
2. **Mock Environment Isolation:**
   - The environment provides isolated, simulated instances of Email, Calendar, and Document tools with persistent state tracking. It intentionally does not connect to live external OAuth providers or real-world cloud mailboxes to prevent accidental data exfiltration during security tests.
3. **Audit Log Cryptographic Chaining:**
   - Hash chaining provides verifiable tamper detection against modification or row insertion. However, if an attacker achieves full administrative control of the host machine and filesystem, they could theoretically recompute an entire alternative chain. Hardware-secured signing (HSMs) or append-only cloud ledgers are recommended for production enterprise grade deployments.
4. **Policy Engine Extensibility:**
   - The policy engine enforces strict structural schemas, destination domain boundaries, classification limits, and multi-step sequence patterns. Complex semantic natural-language obfuscation (e.g. steganographic ciphers within benign words) requires complementary deep semantic scanners before action proposal generation.
