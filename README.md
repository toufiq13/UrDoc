# UrDoc — Full-Stack App (Node.js + React)

A full-stack application with an **Express** backend and a **React + Vite** frontend.

---

## Project Structure

```
UrDoc/
├── backend/          ← Node.js + Express (port 5000)
│   ├── index.js
│   └── package.json
├── frontend/         ← React + Vite (port 5173)
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
└── README.md
```

---

## API Endpoints

| Method | Endpoint      | Description               |
|--------|-------------- |---------------------------|
| GET    | /api/health   | Returns server status     |
| GET    | /api/items    | Returns a list of items   |
| POST   | /api/items    | Creates a new item        |

---

## Run Instructions

### 1. Start the Backend

Open a terminal and run:

```bash
cd backend
npm install
npm run dev
```

Backend will start at **http://localhost:5000**

### 2. Start the Frontend

Open a **second terminal** and run:

```bash
cd frontend
npm install
npm run dev
```

Frontend will start at **http://localhost:5173** (opens automatically in browser)

---

## Validation

Once both servers are running, opening **http://localhost:5173** will:

- Show a green **"Server is running"** health badge (data from `/api/health`)
- List items fetched from `/api/items`
- Allow creating new items via the POST form

No configuration changes required — everything works out of the box.

---

## Tech Stack

| Layer    | Technology          |
|----------|---------------------|
| Backend  | Node.js, Express    |
| Frontend | React 18, Vite 5    |
| HTTP     | Axios               |
| CORS     | cors (npm package)  |
