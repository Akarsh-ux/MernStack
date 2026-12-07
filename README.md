# StockPro – Inventory and Stock Management System

A full-stack MERN application for managing products, categories, suppliers, stock movements, users and inventory reports. Every number on the dashboard and every report is calculated live from MongoDB. There is no hardcoded sample data.

## Technology Stack

| Layer       | Technology                                  |
|-------------|---------------------------------------------|
| Frontend    | React 18, Vite, React Router, Axios, Recharts, Lucide icons |
| Backend     | Node.js, Express.js                         |
| Database    | MongoDB with Mongoose (MongoDB Atlas for hosting) |
| Auth        | JWT (jsonwebtoken) + bcrypt password hashing |
| Styling     | Custom CSS3 with variables, responsive layout, light/dark mode |
| API client  | Axios                                       |

## Features

- **Authentication:** registration, login, logout, JWT sessions, bcrypt-hashed passwords, change password.
- **Roles:** **Admin** (full access) and **Staff** (view inventory, record stock in/out, view history). The first account created becomes Admin.
- **Dashboard:** total products, total stock, low-stock count, out-of-stock count, total suppliers, inventory value; stock overview chart, stock-in vs stock-out chart (14 days), category distribution chart, recent activity and low-stock list.
- **Products:** add, edit, delete, view details; search by name or SKU; filter by category and stock level; sort; pagination; automatic low/out-of-stock status; duplicate SKUs are rejected.
- **Categories:** add, edit, delete, view products per category. A category with products cannot be deleted until those products are moved to another category.
- **Suppliers:** add, edit, delete (blocked while linked to products or stock records), view products per supplier.
- **Stock management:**
  - *Stock In* with supplier, date, unit cost, invoice and batch numbers, and notes.
  - *Stock Out* with a reason (sale, damaged, expired, returned to supplier, internal use, other).
  - *Stock Adjustment* (admin) to correct quantities with a required reason.
  - Stock can never go negative. Each transaction records the user who made it and the before/after quantity.
- **Stock history:** filter by type, category, product and date range.
- **Reports (admin):** current inventory, low stock, out of stock, stock in, stock out, movement history, category-wise inventory, inventory valuation. Each report has date, category and product filters, CSV export (with spreadsheet-injection protection) and a print-friendly layout.
- **Notifications:** low stock, out of stock, stock updates, product created or deleted. Shown in the bell menu and on the Notifications page, with read/unread tracking.
- **User management (admin):** change roles, enable or disable accounts, remove users.
- **UI:** Chalk White (#F8F7F2), Ink Black (#171717) and Sunset Orange (#FF7A35) theme, with orange gradient buttons. Responsive for desktop, tablet and mobile. Light and dark mode. Toast notifications and loading indicators.

## Project Structure

```
inventory-system/
├── start.bat                  # Windows one-click launcher
├── README.md
├── backend/
│   ├── .env.example           # Environment variable template
│   ├── server.js              # Express app entry point
│   ├── config/db.js           # MongoDB connection
│   ├── models/                # Mongoose schemas (User, Product, Category, Supplier, StockTransaction, Notification)
│   ├── controllers/           # Business logic for each resource
│   ├── routes/                # REST route definitions
│   ├── middleware/            # JWT auth, role authorization, centralized error handler
│   └── utils/                 # ApiError, asyncHandler, validators, stock alerts, CSV helpers
└── frontend/
    ├── .env.example
    ├── index.html
    ├── vite.config.js         # Dev server + /api proxy to the backend
    └── src/
        ├── api/axios.js       # Axios instance with JWT interceptor
        ├── context/           # Auth, Theme and Toast providers
        ├── components/        # Layout, ProtectedRoute, Modal, Pagination, badges, cards...
        ├── pages/             # Login, Register, Dashboard, Products, ProductForm, ProductDetails,
        │                      # Categories, Suppliers, StockIn, StockOut, StockAdjust, StockHistory,
        │                      # Reports, Notifications, Users, Settings
        ├── utils/format.js    # Currency, date and label helpers
        └── index.css          # Theme, layout and responsive styles
```

## Prerequisites

- **Node.js 18 or newer** (LTS recommended): https://nodejs.org
- **MongoDB:** either a local MongoDB Community Server, or a free **MongoDB Atlas** cluster (recommended).

## Quick Start on Windows (one click)

1. Extract the zip file.
2. Double-click **`start.bat`**. On the first run it creates `backend\.env`, then stops.
3. Open `backend\.env` and set `MONGO_URI` and `JWT_SECRET` (see below).
4. Double-click **`start.bat`** again. It installs packages, starts the backend and frontend, and opens http://localhost:5173.
5. Click **Create account**. The first account you create is the Administrator.

## Manual Installation (any OS)

```bash
# 1. Backend
cd backend
cp .env.example .env          # Windows: copy .env.example .env
npm install
npm run dev                   # API runs on http://localhost:5000

# 2. Frontend (open a second terminal)
cd frontend
cp .env.example .env          # optional, sets the currency
npm install
npm run dev                   # App runs on http://localhost:5173
```

Production build of the frontend:

```bash
cd frontend
npm run build                 # creates frontend/dist
npm run preview               # preview the built app
```

Backend in production mode: `cd backend && npm start`.

## MongoDB Configuration

### Option A: MongoDB Atlas (recommended)

1. Create a free cluster at https://cloud.mongodb.com.
2. **Database Access:** create a database user with a username and password.
3. **Network Access:** add your IP address. For development you can allow `0.0.0.0/0`. Restrict this before going live.
4. **Connect → Drivers:** copy the connection string. It looks like:
   `mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/inventory_db?retryWrites=true&w=majority`
5. Replace `<password>` with your real password and paste the string into `backend/.env` as `MONGO_URI`.
   If your password contains special characters, URL-encode them (for example `@` becomes `%40`).

### Option B: Local MongoDB

Install MongoDB Community Server, start it, and use:

```
MONGO_URI=mongodb://127.0.0.1:27017/inventory_db
```

The database and collections are created automatically on first use. The collections are `users`, `products`, `categories`, `suppliers`, `stocktransactions` and `notifications`.

### Indexes

- `products.sku` is unique (duplicate SKUs are rejected).
- `products.name` and `products.category` are indexed for search and filtering.
- `users.email` is unique.
- `categories.name` is unique.
- `stocktransactions` is indexed by product, type and transaction date.

## Environment Variables

**backend/.env.example**

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/inventory_db
JWT_SECRET=change_this_to_a_long_random_secret_string
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

Generate a strong JWT secret with:
`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

**frontend/.env.example**

```env
VITE_CURRENCY=USD
# VITE_API_URL=https://your-backend.example.com/api   (only for separate hosting)
```

## Stock Integrity Design

Stock changes use single atomic database updates rather than read-then-write:

- **Stock Out** only updates the product when `currentStock >= quantity`, so stock can never go negative even with simultaneous requests.
- **Stock Adjustment** only updates when the stock still equals the value that was read. If someone else changed it first, the user gets a "please refresh" message.
- If saving the transaction history record fails, the stock change is rolled back.

This approach works on any MongoDB deployment, including a standalone local server. The code is written so that it can move to multi-document transactions on Atlas if you need them later.

## API Documentation

All endpoints are prefixed with `/api`. Protected routes need the header `Authorization: Bearer <token>`.

Successful responses look like `{ "success": true, "message": "...", "data": ... }` and list responses also include `pagination`. Errors look like `{ "success": false, "message": "...", "errors": null }`.

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/auth/register` | Public | Create an account (first account becomes admin) |
| POST | `/auth/login` | Public | Log in, returns JWT and user |
| POST | `/auth/logout` | Logged in | Logout confirmation |
| GET | `/auth/me` | Logged in | Current user |
| PUT | `/auth/change-password` | Logged in | Change own password |
| GET | `/users` | Admin | List users (`search`, `page`, `limit`) |
| PUT | `/users/:id` | Admin | Update name, role, `isActive` |
| DELETE | `/users/:id` | Admin | Remove a user |
| GET | `/products` | Logged in | List products (`search`, `category`, `supplier`, `stockStatus=low|out`, `sortBy=name|sku|price|stock|created`, `order=asc|desc`, `page`, `limit`) |
| GET | `/products/:id` | Logged in | Product details |
| POST | `/products` | Admin | Create product (starts at 0 stock) |
| PUT | `/products/:id` | Admin | Update product details |
| DELETE | `/products/:id` | Admin | Delete product |
| GET | `/categories` | Logged in | List categories with product counts |
| GET | `/categories/:id/products` | Logged in | Products in a category |
| POST | `/categories` | Admin | Create category |
| PUT | `/categories/:id` | Admin | Update category |
| DELETE | `/categories/:id?reassignTo=ID` | Admin | Delete category (reassign products first) |
| GET | `/suppliers` | Logged in | List suppliers with product counts |
| GET | `/suppliers/:id/products` | Logged in | Products from a supplier |
| POST | `/suppliers` | Admin | Create supplier |
| PUT | `/suppliers/:id` | Admin | Update supplier |
| DELETE | `/suppliers/:id` | Admin | Delete supplier (blocked if linked) |
| POST | `/stock/in` | Logged in | Record stock in |
| POST | `/stock/out` | Logged in | Record stock out |
| POST | `/stock/adjust` | Admin | Set exact stock quantity with reason |
| GET | `/stock/history` | Logged in | Movement history (`type`, `productId`, `categoryId`, `from`, `to`, `page`, `limit`) |
| GET | `/dashboard/stats` | Logged in | Summary cards |
| GET | `/dashboard/charts` | Logged in | Chart data, recent activity, low-stock list |
| GET | `/reports/:type` | Admin | Report data. Types: `current-inventory`, `low-stock`, `out-of-stock`, `stock-in`, `stock-out`, `movements`, `category`, `valuation`. Filters: `from`, `to`, `categoryId`, `productId`. Add `format=csv` to download. |
| GET | `/notifications` | Logged in | List notifications (`unread=true`, `page`, `limit`) |
| PATCH | `/notifications/:id/read` | Logged in | Mark one as read |
| PATCH | `/notifications/read-all` | Logged in | Mark all as read |
| GET | `/health` | Public | Health check (mounted at `/api/health`) |

### Example requests

```bash
# Register the first user (becomes Admin)
curl -X POST http://localhost:5000/api/auth/register -H "Content-Type: application/json" \
  -d '{"name":"Admin","email":"admin@example.com","password":"secret123"}'

# Stock in
curl -X POST http://localhost:5000/api/stock/in -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" -d '{"productId":"PRODUCT_ID","quantity":50,"unitCost":4.5}'
```

## Screenshots

Add screenshots of the dashboard, products, stock in/out, reports and mobile views to a `docs/screenshots/` folder and link them here:

- `docs/screenshots/dashboard.png`
- `docs/screenshots/products.png`
- `docs/screenshots/stock-in.png`
- `docs/screenshots/reports.png`

## Deployment

The app has three parts: MongoDB Atlas (database), a backend host and a frontend host.

1. **Database:** create an Atlas cluster as described above and copy its connection string.
2. **Backend (Render, Railway or similar):**
   - Root directory: `backend`
   - Build command: `npm install`
   - Start command: `npm start`
   - Environment variables: `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_URL` (your frontend URL, for example `https://stockpro.vercel.app`).
   - Node version: 18 or newer.
3. **Frontend (Vercel, Netlify or similar):**
   - Root directory: `frontend`
   - Build command: `npm run build`
   - Output directory: `dist`
   - Environment variables: `VITE_API_URL` set to your backend API, for example `https://stockpro-api.onrender.com/api`, and `VITE_CURRENCY`.
   - Add a rewrite rule so that all paths serve `index.html` (needed for direct links such as `/products`). On Netlify, add a `_redirects` file containing `/* /index.html 200`. On Vercel, add `vercel.json` with `{ "rewrites": [{ "source": "/(.*)", "destination": "/" }] }`.
4. In Atlas **Network Access**, allow your backend host's outgoing IPs (or `0.0.0.0/0` for simple setups).
5. Use a long random `JWT_SECRET` in production and never commit `.env` files.

## Security Notes

- Passwords are hashed with bcrypt (10 rounds) and are never returned by the API.
- JWT secrets and database credentials are loaded from environment variables only.
- Inputs are validated on both frontend and backend. The backend returns clear 400, 401, 403, 404 and 409 errors.
- Helmet sets secure HTTP headers. Login and registration are rate-limited.
- Role-based middleware protects every admin-only route. Staff cannot change prices, products, suppliers, categories or reports.
- Search input is escaped before it is used in regular expressions.
- CSV exports protect against spreadsheet formula injection.

## Known Limitations

- Product images are added by URL rather than file upload.
- Stock In, Stock Out and Adjustment product dropdowns load the first 100 products by name. Use the Products page search for larger catalogues.
- Registration is open so the first admin can be created. In production, disable public registration (or delete the register route) after your admin accounts are set up, and let admins create users.
- Notifications are shared by all users. They are not personal per user.

## Testing Checklist

Run through these after starting the app:

- Register the first account (Admin) and log in and out. Register a second account (Staff) and confirm Staff cannot see admin-only menu items.
- Create a category and a supplier. Add a product with a unique SKU and confirm a duplicate SKU is rejected.
- Stock In 20 units, then Stock Out 5 units. Confirm the product shows 15. Try to Stock Out 100 and confirm it is rejected.
- Adjust stock to 3 (admin) and confirm a low-stock notification appears.
- Try to delete a category that has products and confirm the reassign prompt appears.
- Open Reports, filter, export CSV and print.
- Switch between light and dark mode. Resize the window to phone width and check the menu.

