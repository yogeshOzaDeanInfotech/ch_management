# Cheque Management System

A full-stack web application for managing cheques, employees, and departments with comprehensive reporting and audit trails.

## 🚀 Features

### Core Functionality

-   **Multi-Admin Authentication**: Secure login system with NextAuth.js
-   **Department Management**: Create, read, update, and delete departments
-   **Employee Management**: Comprehensive employee records with detailed information
-   **Cheque Management**: Track cheques with status management (Hold, Pass, Revert, Cancelled)
-   **Dashboard Analytics**: Real-time statistics and charts
-   **Audit Logging**: Complete audit trail for all admin actions

### Technical Features

-   **Responsive Design**: Works seamlessly on desktop and mobile devices
-   **Real-time Updates**: Automatic data refresh and live statistics
-   **Form Validation**: Comprehensive client-side and server-side validation
-   **Toast Notifications**: User-friendly feedback for all actions
-   **Data Export**: Export functionality for reports
-   **Search & Filter**: Advanced filtering options for all data tables

## 🛠️ Tech Stack

### Frontend

-   **Framework**: Next.js 15 (JavaScript)
-   **Styling**: Tailwind CSS
-   **UI Components**: ShadCN UI (Radix UI primitives)
-   **Forms**: React Hook Form with Zod validation
-   **State Management**: TanStack Query (React Query)
-   **Charts**: Chart.js with react-chartjs-2
-   **Notifications**: React Toastify

### Backend

-   **API**: Next.js API Routes
-   **Database**: MongoDB
-   **ORM**: Prisma
-   **Authentication**: NextAuth.js with credentials provider
-   **Password Hashing**: bcryptjs

### Development Tools

-   **Package Manager**: npm
-   **Linting**: ESLint
-   **Database Management**: Prisma Studio

## 📋 Prerequisites

Before running this application, make sure you have the following installed:

-   Node.js (v18 or higher)
-   npm or yarn
-   MongoDB database (or MongoDB Atlas account)

## 🔧 Installation & Setup

1. **Clone the repository**

    ```bash
    git clone <repository-url>
    cd ch_management
    ```

2. **Install dependencies**

    ```bash
    npm install
    ```

3. **Set up environment variables**
   Create a `.env.local` file in the root directory:

    ```env
    # Database
    DATABASE_URL="mongodb+srv://yogesh3332:tCGdpj1IHnID13J4@cluster0.pwjc7nq.mongodb.net/chmanagement?retryWrites=true&w=majority&appName=Cluster0"

    # NextAuth
    NEXTAUTH_URL="http://localhost:3000"
    NEXTAUTH_SECRET="your-secret-key-here-please-change-in-production"

    # App
    NODE_ENV="development"
    ```

4. **Set up the database**

    ```bash
    # Generate Prisma client
    npm run db:generate

    # Push database schema
    npm run db:push

    # Seed the database with sample data
    npm run db:seed
    ```

5. **Start the development server**

    ```bash
    npm run dev
    ```

6. **Access the application**
   Open [http://localhost:3000](http://localhost:3000) in your browser

## 🔐 Default Login Credentials

After running the seed script, you can log in with:

-   **Email**: admin@example.com
-   **Password**: admin123

## 📊 Database Schema

### Core Models

#### User (Admin)

-   `id`: Unique identifier
-   `name`: Admin name
-   `email`: Login email (unique)
-   `password`: Hashed password
-   `createdAt`, `updatedAt`: Timestamps

#### Department

-   `id`: Unique identifier
-   `name`: Department name (unique)
-   `createdAt`, `updatedAt`: Timestamps
-   **Relations**: Has many employees

#### Employee

-   `id`: Unique identifier
-   `name`: Employee name
-   `mobile`, `email`: Contact information
-   `doj`: Date of joining
-   `skills`: Employee skills
-   `aadhar`, `pan`: Government IDs
-   `dob`: Date of birth
-   `qualification`: Educational qualification
-   `post`: Job position
-   `address`: Physical address
-   `contact`: Additional contact
-   `guardianName`: Guardian information
-   `postalCode`: Postal code
-   `references`: Professional references
-   `departmentId`: Foreign key to Department
-   **Relations**: Belongs to Department, has many Cheques

#### Cheque

-   `id`: Unique identifier
-   `chequeNo`: Unique cheque number
-   `amount`: Cheque amount
-   `issueDate`: Issue date
-   `status`: Enum (NEW, CANCELLED, PASS, REVERT, HOLD)
-   `allocatedEmployeeId`: Foreign key to Employee
-   `serviceProviderId`: Foreign key to ServiceProvider (optional)
-   `depositDate`: Date when cheque was deposited (optional)
-   `rejectionReason`: Reason for rejection (optional)
-   `additionalNotes`: Additional notes (optional)
-   `imageUrl`: Optional cheque image
-   **Relations**: Belongs to Employee, optional ServiceProvider

#### AuditLog

-   `id`: Unique identifier
-   `adminId`: Foreign key to User
-   `action`: Action type (CREATE, UPDATE, DELETE)
-   `entityType`: Entity type (DEPARTMENT, EMPLOYEE, CHEQUE)
-   `entityId`: ID of the affected entity
-   `timestamp`: Action timestamp
-   `details`: Additional action details (JSON)

## 🎯 Usage Guide

### Dashboard

-   View real-time statistics and charts
-   Filter data by time period (Weekly, Monthly, Yearly)
-   Filter by department
-   View recent cheque transactions

### Department Management

-   Create new departments
-   Edit existing departments
-   Delete departments (only if no employees assigned)
-   View employee count per department

### Employee Management

-   Add new employees with comprehensive details
-   Edit employee information
-   Delete employees (only if no cheques assigned)
-   View employee cheque history

### Cheque Management

-   Create new cheques
-   Update cheque status
-   Assign cheques to employees
-   Track cheque lifecycle
-   Upload cheque images (optional)

### Reports & Analytics

-   Cheque status distribution (Pie Chart)
-   Department-wise analysis (Bar Chart)
-   Time-based filtering
-   Export capabilities

## 🔒 Security Features

-   **Authentication**: Secure login with NextAuth.js
-   **Password Hashing**: bcryptjs for password security
-   **Session Management**: JWT-based sessions
-   **Route Protection**: All pages require authentication
-   **Input Validation**: Client and server-side validation
-   **SQL Injection Prevention**: Prisma ORM protection
-   **Audit Trail**: Complete action logging

## 📱 Responsive Design

The application is fully responsive and works on:

-   Desktop computers
-   Tablets
-   Mobile phones
-   Various screen sizes and orientations

## 🚀 Deployment

### Production Build

```bash
npm run build
npm start
```

### Environment Variables for Production

Make sure to set proper environment variables:

-   `DATABASE_URL`: Production database connection
-   `NEXTAUTH_URL`: Production domain
-   `NEXTAUTH_SECRET`: Strong secret key
-   `BLOB_READ_WRITE_TOKEN`: Vercel Blob storage token (for file uploads)

### File Upload Configuration (Vercel Deployment)

This application uses Vercel Blob for file storage in production. To set it up:

1. **Create a Blob Store on Vercel**:

    - Go to [Vercel Dashboard](https://vercel.com/dashboard)
    - Navigate to your project
    - Go to Storage → Blob
    - Create a new Blob store

2. **Get the Token**:

    - Copy the `BLOB_READ_WRITE_TOKEN` from the Blob store settings
    - Add it to your Vercel environment variables

3. **Environment Variables on Vercel**:
    ```
    BLOB_READ_WRITE_TOKEN=vercel_blob_xxxxxxxxxxxxxxxxxxxxx
    ```

**Note**: The application automatically falls back to local file storage during development if the Blob token is not configured.

### File Upload Features

-   **Avatar Upload**: Employee profile pictures
-   **Document Upload**: Aadhaar and PAN card documents with preview
-   **Other Documents**: Additional files with descriptions and previews
-   **Supported Formats**: JPG, PNG, PDF, DOC, DOCX (up to 10MB)
-   **Image Previews**: Automatic thumbnail generation for images
-   **File Management**: View, replace, and remove uploaded files

### Database Migration

```bash
npm run db:push
```

## 📝 API Documentation

### Authentication Endpoints

-   `POST /api/auth/signin`: User login
-   `POST /api/auth/signout`: User logout

### Department Endpoints

-   `GET /api/departments`: Get all departments
-   `POST /api/departments`: Create department
-   `GET /api/departments/[id]`: Get department by ID
-   `PUT /api/departments/[id]`: Update department
-   `DELETE /api/departments/[id]`: Delete department

### Employee Endpoints

-   `GET /api/employees`: Get all employees
-   `POST /api/employees`: Create employee
-   `GET /api/employees/[id]`: Get employee by ID
-   `PUT /api/employees/[id]`: Update employee
-   `DELETE /api/employees/[id]`: Delete employee

### Cheque Endpoints

-   `GET /api/cheques`: Get all cheques
-   `POST /api/cheques`: Create cheque
-   `GET /api/cheques/[id]`: Get cheque by ID
-   `PUT /api/cheques/[id]`: Update cheque
-   `DELETE /api/cheques/[id]`: Delete cheque

### Dashboard Endpoints

-   `GET /api/dashboard/stats`: Get dashboard statistics

### File Upload Endpoints

-   `POST /api/upload`: Upload files (multipart/form-data)
    -   Supports multiple files
    -   Returns array of URLs
    -   Automatically uses Vercel Blob in production, local storage in development
    -   Max file size: 10MB per file
    -   Supported formats: Images (JPG, PNG), Documents (PDF, DOC, DOCX)

## 🛠️ Development

### Available Scripts

-   `npm run dev`: Start development server
-   `npm run build`: Build for production
-   `npm run start`: Start production server
-   `npm run lint`: Run ESLint
-   `npm run db:push`: Push database schema
-   `npm run db:studio`: Open Prisma Studio
-   `npm run db:generate`: Generate Prisma client
-   `npm run db:seed`: Seed database with sample data

### Project Structure

```
ch_management/
├── components/           # Reusable UI components
│   ├── ui/              # ShadCN UI components
│   ├── DataTable.js     # Data table component
│   ├── Chart.js         # Chart components
│   ├── Layout.js        # Main layout
│   └── ProtectedPage.js # Route protection
├── lib/                 # Utility functions
│   ├── prisma.js        # Database client
│   ├── utils.js         # Helper functions
│   └── audit.js         # Audit logging
├── pages/               # Next.js pages
│   ├── api/             # API routes
│   ├── auth/            # Authentication pages
│   ├── dashboard.js     # Dashboard page
│   ├── departments.js   # Department management
│   ├── employees.js     # Employee management
│   ├── cheques.js       # Cheque management
│   └── _app.js          # App configuration
├── prisma/              # Database schema
├── scripts/             # Utility scripts
└── src/                 # Source files
    └── app/
        └── globals.css  # Global styles
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions:

1. Check the documentation
2. Review existing issues
3. Create a new issue with detailed information

## 🔄 Version History

-   **v1.0.0**: Initial release with core features
    -   Multi-admin authentication
    -   Department, Employee, and Cheque management
    -   Dashboard with analytics
    -   Audit logging
    -   Responsive design

## 🎉 Acknowledgments

-   Next.js team for the excellent framework
-   Prisma team for the amazing ORM
-   Radix UI team for accessible components
-   Tailwind CSS team for the utility-first CSS framework
-   Chart.js team for the charting library
