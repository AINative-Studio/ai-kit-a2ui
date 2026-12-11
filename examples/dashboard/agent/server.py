"""
Live-updating dashboard A2UI agent.

Creates a surface with a few metric tiles bound to the data model, then
pushes updateDataModel messages on an interval so the client's bound text
re-renders with no client polling or client-side timer logic at all.

Usage:
    pip install websockets
    python server.py
"""

import asyncio
import json
import random

import websockets

SURFACE_ID = "dashboard"


def build_create_surface_message() -> dict:
    return {
        "type": "createSurface",
        "surfaceId": SURFACE_ID,
        "components": [
            {
                "id": "heading-1",
                "type": "heading",
                "properties": {"level": 2, "value": "Live metrics"},
            },
            {
                "id": "requests-label",
                "type": "text",
                "properties": {"value": "Requests/sec"},
            },
            {
                "id": "requests-value",
                "type": "text",
                "properties": {"value": "/metrics/requestsPerSecond"},
            },
            {
                "id": "latency-label",
                "type": "text",
                "properties": {"value": "P95 latency (ms)"},
            },
            {
                "id": "latency-value",
                "type": "text",
                "properties": {"value": "/metrics/p95LatencyMs"},
            },
            {
                "id": "error-rate-label",
                "type": "text",
                "properties": {"value": "Error rate (%)"},
            },
            {
                "id": "error-rate-value",
                "type": "text",
                "properties": {"value": "/metrics/errorRatePct"},
            },
            {
                "id": "load-slider",
                "type": "slider",
                "properties": {
                    "label": "Load (CPU %)",
                    "value": "/metrics/cpuPct",
                    "min": 0,
                    "max": 100,
                    "showValue": True,
                    "disabled": True,
                },
            },
        ],
        "dataModel": {
            "metrics": {
                "requestsPerSecond": 0,
                "p95LatencyMs": 0,
                "errorRatePct": 0.0,
                "cpuPct": 0,
            }
        },
    }


def random_metrics_update() -> dict:
    return {
        "type": "updateDataModel",
        "surfaceId": SURFACE_ID,
        "updates": [
            {
                "path": "/metrics/requestsPerSecond",
                "operation": "set",
                "value": random.randint(50, 500),
            },
            {
                "path": "/metrics/p95LatencyMs",
                "operation": "set",
                "value": random.randint(20, 300),
            },
            {
                "path": "/metrics/errorRatePct",
                "operation": "set",
                "value": round(random.uniform(0.0, 5.0), 2),
            },
            {
                "path": "/metrics/cpuPct",
                "operation": "set",
                "value": random.randint(10, 95),
            },
        ],
    }


async def handle_connection(websocket):
    await websocket.send(json.dumps(build_create_surface_message()))

    try:
        while True:
            await asyncio.sleep(1)
            await websocket.send(json.dumps(random_metrics_update()))
    except websockets.ConnectionClosed:
        pass


async def main():
    async with websockets.serve(handle_connection, "localhost", 8766):
        print("Dashboard agent listening on ws://localhost:8766")
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
