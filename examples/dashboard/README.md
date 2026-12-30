# Dashboard (A2UI example)

A live-updating metrics dashboard: the agent pushes an `updateDataModel`
message once a second with new random metrics, and the client's bound cards,
chart and table re-render with no client-side polling or timers.

Demonstrates:
- Server-driven, interval-pushed `updateDataModel` updates
- Multiple components bound to different paths in the same data model
- `card`, `row` and `column` layout
- A `chart` and a sortable `table` bound to the same history
- A `disabled` slider used purely as a live value display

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

Open the printed local URL (typically `http://localhost:5173`). Watch the
numbers update every second with no page interaction.
