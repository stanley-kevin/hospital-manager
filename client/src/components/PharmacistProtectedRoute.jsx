import { Navigate } from 'react-router-dom';
import { PharmacistAuth } from '../services/pharmacyApi';

export default function PharmacistProtectedRoute({ children }) {
    if (!PharmacistAuth.isLoggedIn()) {
        return <Navigate to="/pharmacist-login" replace />;
    }
    return children;
}

