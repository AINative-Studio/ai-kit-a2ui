"""
Live-updating dashboard A2UI agent.

Creates a surface with metric cards, a chart and a table bound to the data
model, then pushes updateDataModel messages on an interval so they all
re-render with no client polling or client-side timer logic at all.

Usage:
    pip install websockets
    python server.py
"""

import asyncio
import json
import random
import time

import websockets

SURFACE_ID = "dashboard"
HISTORY_LENGTH = 10


def metric_card(card_id: str, title: str, path: str) -> list:
    return [
        {
            "id": card_id,
            "type": "card",
            "properties": {"subtitle": title},
            "children": [f"{card_id}-value"],
        },
        {"id": f"{card_id}-value", "type": "text", "properties": {"value": path}},
    ]


def build_create_surface_message() -> dict:
    return {
        "type": "createSurface",
        "surfaceId": SURFACE_ID,
        "components": [
            {
                "id": "page",
                "type": "column",
                "properties": {"gap": 24},
                "children": ["heading-1", "metrics", "load-slider", "requests-chart", "readings"],
            },
            {
                "id": "heading-1",
                "type": "heading",
                "properties": {"level": 2, "value": "Live metrics"},
            },
            {
                "id": "metrics",
                "type": "row",
                "properties": {"gap": 12},
                "children": ["requests", "latency", "error-rate"],
            },
            *metric_card("requests", "Requests/sec", "/metrics/requests"),
            *metric_card("latency", "P95 latency (ms)", "/metrics/latency"),
            *metric_card("error-rate", "Error rate (%)", "/metrics/errorRate"),
            {
                "id": "load-slider",
                "type": "slider",
                "properties": {
                    "label": "Load (CPU %)",
                    "value": "/metrics/cpu",
                    "min": 0,
                    "max": 100,
                    "showValue": True,
                    "disabled": True,
                },
            },
            {
                "id": "requests-chart",
                "type": "chart",
                "properties": {
                    "kind": "line",
                    "title": "Requests and latency",
                    "data": "/history",
                    "x": "time",
                    "series": [
                        {"key": "requests", "label": "Requests/sec"},
                        {"key": "latency", "label": "P95 latency (ms)"},
                    ],
                    "goal": 200,
                    "emptyText": "Waiting for the first reading",
                },
            },
            {
                "id": "readings",
                "type": "table",
                "properties": {
                    "caption": "Recent readings",
                    "columns": [
                        {"key": "time", "label": "Time"},
                        {"key": "requests", "label": "Requests/sec", "align": "right", "sortable": True},
                        {"key": "latency", "label": "Latency (ms)", "align": "right", "sortable": True},
                        {"key": "errorRate", "label": "Errors (%)", "align": "right", "sortable": True},
                    ],
                    "rows": "/history",
                    "rowKey": "time",
                    "emptyText": "Waiting for the first reading",
                },
            },
        ],
        "dataModel": {
            "metrics": {"requests": 0, "latency": 0, "errorRate": 0.0, "cpu": 0},
            "history": [],
        },
    }


def random_metrics() -> dict:
    return {
        "requests": random.randint(50, 500),
        "latency": random.randint(20, 300),
        "errorRate": round(random.uniform(0.0, 5.0), 2),
        "cpu": random.randint(10, 95),
    }


def metrics_update(metrics: dict, history: list) -> dict:
    return {
        "type": "updateDataModel",
        "surfaceId": SURFACE_ID,
        "updates": [
            {"path": "/metrics", "operation": "set", "value": metrics},
            {"path": "/history", "operation": "set", "value": history},
        ],
    }


async def handle_connection(websocket):
    await websocket.send(json.dumps(build_create_surface_message()))
    history = []

    try:
        while True:
            await asyncio.sleep(1)
            metrics = random_metrics()
            reading = {"time": time.strftime("%H:%M:%S"), **metrics}
            history = [*history, reading][-HISTORY_LENGTH:]
            await websocket.send(json.dumps(metrics_update(metrics, history)))
    except websockets.ConnectionClosed:
        pass


async def main():
    async with websockets.serve(handle_connection, "localhost", 8766):
        print("Dashboard agent listening on ws://localhost:8766")
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
