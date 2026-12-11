# Contact form (A2UI example)

A minimal contact form: the agent generates the form, validates the
submission server-side, and reports errors or success back to the UI via
`updateDataModel` — no client-side validation logic at all.

Demonstrates:
- `createSurface` generating a form from the agent
- Two-way data binding: typed input reaches the agent's `userAction.dataModel`
  without any per-keystroke `action` on the fields
- Server-driven validation errors and success messages via `updateDataModel`

## Run it

In one terminal, start the agent:

```bash
cd agent
pip install websockets
python server.py
```

In another terminal, start the client:

```bash
cd client
npm install
npm run dev
```

Open the printed local URL (typically `http://localhost:5173`). Try
submitting with an invalid email, then with a valid one.
