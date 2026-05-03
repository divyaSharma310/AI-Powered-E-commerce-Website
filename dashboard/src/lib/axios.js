import axios from "axios";

export const axiosInstance = axios.create({
  baseURL: import.meta.env.MODE === "development"
    ? "http://localhost:5000/api/v1" // Jab aap computer par test kar rahe ho
    : "https://ai-powered-e-commerce-website-otec.onrender.com/api/v1", // Jab site Netlify par live ho
  withCredentials: true,
});