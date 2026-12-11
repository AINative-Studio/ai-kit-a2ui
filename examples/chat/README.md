# Chat with embedded UI (A2UI example)

A minimal support chat where the agent can embed interactive A2UI
components directly into the conversation — not just plain text. Ask about
an order and, if it's shipped, the agent's reply includes a "Track package"
button embedded in the chat history; clicking it sends a `userAction` like
any other component.

Demonstrates:
- `updateComponents` appending new messages (and an embedded button) to a
  growing `container`'s `children` list, by id
- A button embedded inside chat history driving its own agent round-trip
- Clearing an input's bound value via `updateDataModel` after send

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

Open the printed local URL (typically `http://localhost:5173`). Try typing
`status of a1001` (shipped, embeds a Track package button),
`status of a1002` (still processing), or anything else.
