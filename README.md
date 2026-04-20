# TICO_server (Backend)

TICO_server is the backend for an AI-powered chat application. It serves API endpoints for real-time chat, manages authentication, integrates with Google Generative AI for responses, and handles media processing using ImageKit.

## Table of Contents

1. [Features](#features)
2. [Technologies Used](#technologies-used)
3. [Setup and Installation](#setup-and-installation)
4. [Environment Variables](#environment-variables)
5. [Available Scripts](#available-scripts)
6. [Running the Application](#running-the-application)
7. [Folder Structure](#folder-structure)
8. [License](#license)

## Features

- **API Endpoints**: Provides endpoints for real-time chat functionality.
- **Authentication**: Secures user access using **Clerk**.
- **AI Capabilities**: Leverages Google Generative AI for dynamic responses.
- **Media Processing**: Supports image upload and optimization with **ImageKit**.
- **Database Management**: Uses **MongoDB** for storing chat data.

## Technologies Used

- **Node.js**: JavaScript runtime for server-side scripting.
- **Express**: Web framework for building the backend API.
- **Mongoose**: Object Data Modeling (ODM) library for MongoDB.
- **Clerk**: Authentication and user management.
- **ImageKit**: Media upload and optimization.
- **Google Generative AI**: Provides AI-driven responses.
- **Cors**: Middleware for handling cross-origin requests.
- **Nodemon**: Development tool for automatically restarting the server on file changes.

## Setup and Installation

### Prerequisites

```plaintext
- Node.js: Ensure Node.js (v16 or above) is installed on your system. Download from https://nodejs.org/
- MongoDB: A running MongoDB instance (local or cloud-hosted).
```

### Installation

Clone the repository:

```
git clone https://github.com/your-username/TICO_server.git
cd TICO_server
```

Install dependencies:

```npm install```  or  ```yarn install```

### Environment Variables

Create a ```.env``` file in the root of the project and add the following variables:

```
# ImageKit credentials for media handling
IMAGE_KIT_ENDPOINT=your_imagekit_endpoint
IMAGE_KIT_PUBLIC_KEY=your_imagekit_public_key
IMAGE_KIT_PRIVATE_KEY=your_imagekit_private_key

# MongoDB connection string
MONGO=your_mongodb_connection_string

# Clerk API keys for authentication
CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
CLERK_SECRET_KEY=your_clerk_secret_key

# Frontend client
```

### Available Scripts


In the project directory, you can run:

```
- npm start: Starts the application in development mode using Nodemon.
```
### Running the Application

Start the backend server:


```npm start```

The backend should now be running on the port specified in the .env file (default is ```http://localhost:5000```).

The server is now ready to handle requests from the frontend and manage chat, AI responses, and media uploads.

### Folder Structure

```
TICO_server/
├── models/               # Database schemas for MongoDB
├── routes/               # API endpoints for the application
├── utils/                # Helper functions and middleware
├── index.js              # Main server entry point
├── .env                  # Environment variables (not tracked by Git)
├── package.json          # Project dependencies and scripts
└── README.md             # Documentation for the backend
```
### License

MIT License

Copyright (c) TICO RWANDA 2024

```
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```
---

Enjoy building with TICO_Server! 🚀


