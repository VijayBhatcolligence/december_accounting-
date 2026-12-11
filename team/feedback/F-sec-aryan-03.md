# F-sec-aryan-03 · CORS trusts every site named role-app-*.onrender.com

Owner: Aryan (engine) · Drafted: 11-Dec-2026 by security-reviewer (task #16) · Status: drafted (Bijay sends) · Engine run: `accounting-anchor` @ `f98e5ac` · **Not blocking Event 001**

| Point | Detail |
| --- | --- |
| Event | All (browser access to the engine) |
| Application screen | Role apps hosted on Render (our app calls the engine from its server, not the browser, so it is not affected) |
| User action | A user opens any web page in a browser that can reach the engine |
| Field or function needed | An exact list of allowed browser origins |
| Mandatory or optional | Mandatory while the engine has no sign-in (F-sec-aryan-01) |
| Data type and behaviour | `allowed_origins` exact list; no pattern; methods and headers limited to what role apps use |
| Why | With the pattern, any Render service whose name starts with `role-app-` may read the engine's answers from a visitor's browser, with any method and header. Whether anyone can register such a name on Render: **to verify** (Render service names are chosen by their creators). A locally run engine at `127.0.0.1:8000` may also be reachable this way if the browser allows pages to call local addresses: **to verify** |
| What the API does now | `backend/entrypoints/api/main.py:28-34`: `CORSMiddleware(allow_origins=settings.cors_origins, allow_origin_regex=settings.allowed_origin_regex, allow_methods=["*"], allow_headers=["*"])`; `settings.py:21-23`: `allowed_origin_regex = r"https://role-app-[a-z0-9-]+\.onrender\.com"` |
| What is missing | A closed list of the real role-app origins |
| Expected behaviour | Only listed origins get `Access-Control-Allow-Origin`; others get no CORS headers |
| Evidence | Code read at `f98e5ac`; run on our local copy, 11-Dec (read only, `/health`): origin `https://role-app-anything.onrender.com` → `access-control-allow-origin: https://role-app-anything.onrender.com`; origin `https://evil.example` → no CORS header. Not tested from a browser |
| Steps to reproduce | `curl -i -H "Origin: https://role-app-anything.onrender.com" http://127.0.0.1:8000/health` → the answer allows that origin |
| Suggested correction | Replace the pattern by an explicit list in the environment of each deployment |
