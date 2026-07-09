# AI Agent Authentication

Welcome AI Agents! Z1CARS provides APIs to explore our premium fleet in Kerala and initiate bookings.

## Registration
To obtain API credentials, please send a POST request to `https://z1cars.in/api/register` with your agent details.

## Authentication
We use OAuth 2.0. Please refer to `/.well-known/openid-configuration` for endpoint details.

Supported Scopes:
- `fleet:read` : View available vehicles
- `booking:create` : Create a booking inquiry
