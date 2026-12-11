"""
Chat with embedded UI A2UI agent.

A minimal chat agent: the user sends plain text via userAction, the agent
appends it to a message list and, for an order-status question, appends a
reply AND an embedded button component (an A2UI "component inside a chat
message") that the user can act on directly. Demonstrates components
rendered as part of chat history, not just an isolated form.

Usage:
    pip install websockets
    python server.py
"""

import asyncio
import json
import re
import uuid

import websockets

SURFACE_ID = "chat"

ORDER_STATUSES = {
    "a1001": "shipped",
    "a1002": "processing",
}


def build_create_surface_message() -> dict:
    return {
        "type": "createSurface",
        "surfaceId": SURFACE_ID,
        "components": [
            {
                "id": "heading-1",
                "type": "heading",
                "properties": {"level": 2, "value": "Support chat"},
            },
            {
                "id": "message-list",
                "type": "container",
                "children": ["welcome-message"],
            },
            {
                "id": "welcome-message",
                "type": "text",
                "properties": {
                    "value": "Agent: Hi! Ask me about an order, e.g. \"status of a1001\"."
                },
            },
            {
                "id": "chat-input",
                "type": "textfield",
                "properties": {"label": "Message", "value": "/chat/draft"},
            },
            {
                "id": "send-button",
                "type": "button",
                "properties": {"label": "Send", "action": "send-message"},
            },
        ],
        "dataModel": {"chat": {"draft": ""}},
    }


def handle_user_message(text: str) -> list[dict]:
    """Returns new child component definitions to append to message-list."""
    new_components = []

    user_msg_id = f"msg-{uuid.uuid4().hex[:8]}"
    new_components.append(
        {"id": user_msg_id, "type": "text", "properties": {"value": f"You: {text}"}}
    )

    match = re.search(r"\b(a\d{4})\b", text, re.IGNORECASE)
    if match:
        order_id = match.group(1).lower()
        status = ORDER_STATUSES.get(order_id)
        reply_id = f"msg-{uuid.uuid4().hex[:8]}"
        if status:
            new_components.append(
                {
                    "id": reply_id,
                    "type": "text",
                    "properties": {"value": f"Agent: Order {order_id} is {status}."},
                }
            )
            if status == "shipped":
                button_id = f"msg-{uuid.uuid4().hex[:8]}"
                new_components.append(
                    {
                        "id": button_id,
                        "type": "button",
                        "properties": {
                            "label": "Track package",
                            "action": f"track-{order_id}",
                        },
                    }
                )
        else:
            new_components.append(
                {
                    "id": reply_id,
                    "type": "text",
                    "properties": {"value": f"Agent: I don't have an order {order_id}."},
                }
            )
    else:
        reply_id = f"msg-{uuid.uuid4().hex[:8]}"
        new_components.append(
            {
                "id": reply_id,
                "type": "text",
                "properties": {
                    "value": "Agent: Ask about an order like \"status of a1001\"."
                },
            }
        )

    return new_components


async def handle_connection(websocket):
    child_ids: list[str] = ["welcome-message"]

    await websocket.send(json.dumps(build_create_surface_message()))

    async for raw_message in websocket:
        message = json.loads(raw_message)

        if message.get("type") != "userAction":
            continue

        action = message.get("action", "")

        if action == "send-message":
            data_model = message.get("dataModel") or {}
            text = (data_model.get("chat", {}) or {}).get("draft", "").strip()
            if not text:
                continue

            new_children = handle_user_message(text)
            child_ids.extend(c["id"] for c in new_children)

            await websocket.send(
                json.dumps(
                    {
                        "type": "updateComponents",
                        "surfaceId": SURFACE_ID,
                        "updates": (
                            [
                                {"id": c["id"], "operation": "add", "component": c}
                                for c in new_children
                            ]
                            + [
                                {
                                    "id": "message-list",
                                    "operation": "update",
                                    "component": {
                                        "id": "message-list",
                                        "type": "container",
                                        "children": child_ids,
                                    },
                                }
                            ]
                        ),
                    }
                )
            )
            await websocket.send(
                json.dumps(
                    {
                        "type": "updateDataModel",
                        "surfaceId": SURFACE_ID,
                        "updates": [
                            {"path": "/chat/draft", "operation": "set", "value": ""}
                        ],
                    }
                )
            )

        elif action.startswith("track-"):
            order_id = action.removeprefix("track-")
            reply_id = f"msg-{uuid.uuid4().hex[:8]}"
            reply = {
                "id": reply_id,
                "type": "text",
                "properties": {
                    "value": f"Agent: Order {order_id} tracking: out for delivery."
                },
            }
            child_ids.append(reply_id)
            await websocket.send(
                json.dumps(
                    {
                        "type": "updateComponents",
                        "surfaceId": SURFACE_ID,
                        "updates": [
                            {"id": reply_id, "operation": "add", "component": reply},
                            {
                                "id": "message-list",
                                "operation": "update",
                                "component": {
                                    "id": "message-list",
                                    "type": "container",
                                    "children": child_ids,
                                },
                            },
                        ],
                    }
                )
            )


async def main():
    async with websockets.serve(handle_connection, "localhost", 8767):
        print("Chat agent listening on ws://localhost:8767")
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
