![NASA Space Photos: choosing dates from the calendar and the date picker](screenshot.gif)

# NASA APOD Photo Gallery
This repository contains the source for an [Angular application](https://nasa-apod-photo-gallery.onrender.com/) for viewing images in NASA's Astronomy Picture of the Day (APOD) series. The application provides users with a calendar interface for finding the captioned images by date, and downloading each image or its HD version. Users can also watch any video that NASA uploaded as its "Picture of the Day." The application retrieves images and videos via the space agency's API, through a small Express server that keeps the API key out of the browser.

## Requirements

#### Node.js

- Node.js 24.15 or later (see `engines` in `package.json`).

#### External API Key

- This project reads NASA's APOD service at https://science.nasa.gov/wp-json/wp/v2/apod-basic for images and videos. It replaced the old `api.nasa.gov/planetary/apod` endpoint. To get an API key, visit: https://api.nasa.gov
- Set it in the `TOKEN` environment variable. Without it the server falls back to NASA's shared `DEMO_KEY`. The new endpoint accepts a key "for expanded usage" but does not currently require one.

#### Key Dependencies

- [Node.js](https://nodejs.org/en/) with [Express.js](https://expressjs.com/) web framework
- [Angular](https://angular.dev/) web framework
- [Angular Material](https://material.angular.dev/) components for Angular
- [Material Icons](https://fonts.google.com/icons) font

## Getting started

```sh
npm install
npm run build        # build the client into dist/
npm start            # serve the app and /api on http://localhost:8080
```

Environment variables:

| Variable | Default    | Purpose                    |
| -------- | ---------- | -------------------------- |
| `TOKEN`  | `DEMO_KEY` | NASA API key (server only) |
| `PORT`   | `8080`     | Port the server listens on |

### Development

Run these in two terminals:

```sh
npm run dev:server   # Express API on :8080, restarts on change
npm run dev          # Angular dev server on :4200, proxies /api to :8080
```

Then open http://localhost:4200.

### Tests

```sh
npm test             # server tests, client tests, and date tests in several time zones
```

## Deployment

The app runs on [Render](https://render.com) as a free web service, defined in `render.yaml`.

1. In the Render dashboard, choose **New → Blueprint** and connect this repository.
2. Enter your NASA API key for `TOKEN` when prompted.
3. Render builds with `npm ci && npm run build`, starts with `npm start`, and redeploys on every push to `master`.

Free services spin down after about 15 minutes without traffic, so the first request after that takes a little longer.

## Author
**Gary Pang** - [garypang.dev](https://garypang.dev)

## References
- [NASA Open APIs](https://api.nasa.gov) (APOD: `https://science.nasa.gov/wp-json/wp/v2/apod-basic`)
