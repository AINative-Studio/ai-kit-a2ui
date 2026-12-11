"""
Contact form A2UI agent.

Generates a contact form surface, validates input server-side on submit,
and sends validation errors back as an updateDataModel message so the
client's bound text fields show them without any client-side validation
logic of their own.

Usage:
    pip install websockets
    python server.py
"""

import asyncio
import json
import re

import websockets

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

SURFACE_ID = "contact-form"


def build_create_surface_message() -> dict:
    return {
        "type": "createSurface",
        "surfaceId": SURFACE_ID,
        "components": [
            {
                "id": "heading-1",
                "type": "heading",
                "properties": {"level": 2, "value": "Contact us"},
            },
            {
                "id": "name-field",
                "type": "textfield",
                "properties": {"label": "Name", "value": "/form/name", "required": True},
            },
            {
                "id": "email-field",
                "type": "textfield",
                "properties": {
                    "label": "Email",
                    "value": "/form/email",
                    "inputType": "email",
                    "required": True,
                },
            },
            {
                "id": "email-error",
                "type": "text",
                "properties": {"value": "/form/emailError"},
            },
            {
                "id": "message-field",
                "type": "textfield",
                "properties": {"label": "Message", "value": "/form/message"},
            },
            {
                "id": "submit-button",
                "type": "button",
                "properties": {"label": "Send", "action": "submit-contact-form"},
            },
            {
                "id": "status-text",
                "type": "text",
                "properties": {"value": "/form/status"},
            },
        ],
        "dataModel": {
            "form": {
                "name": "",
                "email": "",
                "emailError": "",
                "message": "",
                "status": "",
            }
        },
    }


def validate(data_model: dict) -> dict[str, str]:
    """Returns {field: error} for anything invalid. Empty dict means valid."""
    form = data_model.get("form", {})
    errors: dict[str, str] = {}

    if not form.get("name", "").strip():
        errors["name"] = "Name is required."

    email = form.get("email", "").strip()
    if not email:
        errors["email"] = "Email is required."
    elif not EMAIL_RE.match(email):
        errors["email"] = "Enter a valid email address."

    return errors


async def handle_connection(websocket):
    data_model = {
        "form": {"name": "", "email": "", "emailError": "", "message": "", "status": ""}
    }

    await websocket.send(json.dumps(build_create_surface_message()))

    async for raw_message in websocket:
        message = json.loads(raw_message)

        if message.get("type") == "userAction":
            incoming_data_model = message.get("dataModel") or {}
            data_model = incoming_data_model or data_model

            if message.get("action") == "submit-contact-form":
                errors = validate(data_model)

                if errors:
                    await websocket.send(
                        json.dumps(
                            {
                                "type": "updateDataModel",
                                "surfaceId": SURFACE_ID,
                                "updates": [
                                    {
                                        "path": "/form/emailError",
                                        "operation": "set",
                                        "value": errors.get("email", errors.get("name", "")),
                                    }
                                ],
                            }
                        )
                    )
                else:
                    await websocket.send(
                        json.dumps(
                            {
                                "type": "updateDataModel",
                                "surfaceId": SURFACE_ID,
                                "updates": [
                                    {"path": "/form/emailError", "operation": "set", "value": ""},
                                    {
                                        "path": "/form/status",
                                        "operation": "set",
                                        "value": "Thanks! We'll be in touch.",
                                    },
                                ],
                            }
                        )
                    )


async def main():
    async with websockets.serve(handle_connection, "localhost", 8765):
        print("Contact form agent listening on ws://localhost:8765")
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
