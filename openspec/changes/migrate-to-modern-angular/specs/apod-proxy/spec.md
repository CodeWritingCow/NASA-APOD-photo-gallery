# Spec Delta

## Purpose

Gives the browser a same-origin way to fetch APOD entries while the NASA API key stays on the server, and limits what the web server publishes.

## ADDED Requirements

### Requirement: Same-origin APOD endpoint
The server SHALL expose `GET /api/apod`, taking an optional `date` query parameter in `YYYY-MM-DD` form. It SHALL return the NASA APOD entry for that date as JSON, or the current entry when `date` is omitted.

#### Scenario: Request with a date
- **WHEN** a client requests `GET /api/apod?date=2017-02-01`
- **THEN** the server responds 200 with the APOD entry for 2017-02-01 as JSON, including its media type, URL, title and explanation

#### Scenario: Request without a date
- **WHEN** a client requests `GET /api/apod` with no date
- **THEN** the server responds 200 with NASA's current APOD entry

### Requirement: API key stays on the server
The server SHALL attach the NASA API key to its NASA requests itself. The key SHALL NOT appear in any response body, header or redirect sent to clients, and no route SHALL return it.

#### Scenario: Key absent from responses
- **WHEN** a client calls `GET /api/apod`, successfully or not
- **THEN** the response does not contain the configured API key

#### Scenario: Legacy token route removed
- **WHEN** a client requests `GET /token`, with or without any custom header
- **THEN** the server does not return the API key

### Requirement: Key configuration
The server SHALL read the NASA API key from the `TOKEN` environment variable. When `TOKEN` is unset, it SHALL use NASA's `DEMO_KEY`.

#### Scenario: Configured key
- **WHEN** the server starts with `TOKEN` set
- **THEN** NASA requests use that key

#### Scenario: Fallback key
- **WHEN** the server starts without `TOKEN`
- **THEN** NASA requests use `DEMO_KEY`

### Requirement: Reject invalid dates without calling NASA
The server SHALL respond 400 with a JSON error, and SHALL NOT call NASA, when `date` is not a real calendar date in `YYYY-MM-DD` form or is before 1995-06-16.

#### Scenario: Malformed date
- **WHEN** a client requests `GET /api/apod?date=2017-2-1` or `?date=yesterday`
- **THEN** the server responds 400 with a JSON error and makes no NASA request

#### Scenario: Before the first APOD
- **WHEN** a client requests `GET /api/apod?date=1995-06-15`
- **THEN** the server responds 400 with a JSON error and makes no NASA request

### Requirement: Map NASA failures to client errors
When NASA's response is unsuccessful, the server SHALL return a JSON error with a status that tells the client what kind of failure occurred.

#### Scenario: Rate limit exceeded
- **WHEN** NASA responds 429
- **THEN** the server responds 429 with a JSON error saying the rate limit was exceeded

#### Scenario: NASA rejects the date
- **WHEN** NASA responds 400 or 404, for example for a date after its latest entry
- **THEN** the server responds with the same status and a JSON error describing the problem

#### Scenario: NASA unavailable
- **WHEN** NASA responds with a 5xx status or the connection fails
- **THEN** the server responds 502 with a JSON error

#### Scenario: NASA too slow
- **WHEN** NASA does not respond within the server's timeout
- **THEN** the server responds 504 with a JSON error

### Requirement: Publish only the built client
The server SHALL serve static files only from the built client output. Server source, package manifests, configuration files and other repository files SHALL NOT be reachable over HTTP.

#### Scenario: Server source is not served
- **WHEN** a client requests `/server.js`, `/package.json` or `/config.json`
- **THEN** the server does not return those files' contents

#### Scenario: Client assets are served
- **WHEN** a client requests a file from the built client output
- **THEN** the server returns that file

### Requirement: Client-side route fallback
For a GET request that matches no static file and is outside `/api/`, the server SHALL return the client's entry page. For an unknown path under `/api/`, it SHALL respond 404 with a JSON error.

#### Scenario: Unknown page path
- **WHEN** a client requests `GET /some/unknown/path`
- **THEN** the server responds with the client's entry page

#### Scenario: Unknown API path
- **WHEN** a client requests `GET /api/unknown`
- **THEN** the server responds 404 with a JSON error

### Requirement: Listen on the configured port
The server SHALL listen on the port in the `PORT` environment variable, defaulting to 8080.

#### Scenario: Port from environment
- **WHEN** the server starts with `PORT=5000`
- **THEN** it accepts HTTP requests on port 5000

#### Scenario: Default port
- **WHEN** the server starts without `PORT`
- **THEN** it accepts HTTP requests on port 8080
