# DaysTracker

A tiny, zero-backend web app to track the time between two dates. Data is stored locally in your browser via localStorage. Supports:

- Create/Read/Update/Delete trackers
- Track until a fixed end date or dynamically "until today"
- Calendar-accurate differences (years, months, days) and total days
- Automatic daily refresh right after midnight
- Simple, responsive UI

## Usage

Open `index.html` in your browser. No build step required.

## Notes

- Date parsing uses local time, avoiding timezone issues with `YYYY-MM-DD` input values.
- "Track until today" causes daily auto-updates; fixed ranges remain static.


