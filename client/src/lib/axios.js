import axios from "axios";
 
export const axiosInstance = axios.create({
    baseURL: import.meta.env.MODE === "development" 
        ? "http://localhost:5000/api/v1" // Local kaam ke liye
        : "https://ai-powered-e-commerce-website-otec.onrender.com/api/v1", // Live site ke liyee
    withCredentials: true,
});
