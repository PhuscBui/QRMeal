# QRMeal

QRMeal is a modern web application that leverages QR code technology to enhance the dining experience. This full-stack application is built with Next.js for the frontend and Node.js/Express for the backend, providing a seamless and interactive platform for restaurants and customers.

## 🚀 Features

- QR code generation and scanning
- Real-time updates using Socket.IO
- Modern UI with Tailwind CSS and Radix UI components
- Responsive design for all devices
- Secure authentication system
- Image upload and processing capabilities
- Interactive data visualization with Recharts

## 🛠️ Tech Stack

### Frontend

- Next.js 15.2.4
- React 19.1.0
- TypeScript
- Tailwind CSS
- Shadcn UI Components
- React Query
- Socket.IO Client
- React Hook Form with Zod validation

### Backend

- Node.js
- Express.js
- TypeScript
- MongoDB
- Socket.IO
- JWT Authentication
- Cloudinary for image storage
- Sharp for image processing

## 📦 Prerequisites

- Node.js (Latest LTS version recommended)
- MongoDB
- npm or yarn package manager

## 🚀 Getting Started

### Installation

1. Clone the repository:

```bash
git clone https://github.com/yourusername/QRMeal.git
cd QRMeal
```

2. Install dependencies for both client and server:

```bash
# Install client dependencies
cd client
npm install

# Install server dependencies
cd ../server
npm install
```

3. Set up environment variables:
   - Create `.env` files in both client and server directories
   - Configure necessary environment variables (see Environment Variables section)

### Running with Docker

1. Make sure both `server/.env` and `client/.env` exist (copy from `.env.example` and fill in your values).
2. Build and start both services:

```bash
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:4000` (health check: `/health`)
- To use Google Cloud Vision image search in Docker, uncomment the `./server/credentials:/app/credentials:ro` volume in `docker-compose.yml` and set `GOOGLE_APPLICATION_CREDENTIALS=/app/credentials/<your-key>.json` in `server/.env`.
- Note: `NEXT_PUBLIC_API_ENDPOINT` and `NEXT_PUBLIC_URL` are baked into the client bundle at build time; pass them via shell env vars or a root `.env` file when deploying to a non-localhost domain.

To stop containers:

```bash
docker compose down
```

### Running the Application (Local)

1. Start the development server:

```bash
# Start the backend server
cd server
npm run dev

# Start the frontend development server
cd client
npm run dev
```

2. Open your browser and navigate to `http://localhost:3000`

## 🔧 Environment Variables

See `client/.env.example` and `server/.env.example` for the complete list of variables.

### Client (`.env`)

```
NEXT_PUBLIC_API_ENDPOINT=http://localhost:4000
NEXT_PUBLIC_URL=http://localhost:3000
# INTERNAL_API_ENDPOINT=http://server:4000
SEPAY_API_TOKEN=your_sepay_api_token
SEPAY_BASE_URL=https://my.sepay.vn/userapi
```

### Server (`.env`)

```
PORT=4000
CLIENT_URL=http://localhost:3000
MONGODB_URI=your_mongodb_uri
MONGODB_DATABASE=your_db_name
PASSWORD_SECRET=your_password_secret
ACCESS_TOKEN_SECRET=your_access_token_secret
REFRESH_TOKEN_SECRET=your_refresh_token_secret
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
SEPAY_API_KEY=your_sepay_webhook_api_key
OPENAI_API_KEY=your_openai_api_key
```

## 📝 Available Scripts

### Client

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

### Server

- `npm run dev` - Start development server with nodemon
- `npm run build` - Build TypeScript files
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Fix ESLint issues
- `npm run prettier` - Check code formatting
- `npm run prettier:fix` - Fix code formatting

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

This project is licensed under the ISC License.

## 👥 Authors

- PhuscBui

## 🙏 Acknowledgments

- Thanks to all contributors who have helped shape this project
- Special thanks to the open-source community for the amazing tools and libraries
