// Login Modal component: staff sign-in popup. Calls onLogin() after a successful staff login.
import { login } from "./api.js";

const modal = () => document.getElementById("staff-login-modal");

export function openLoginModal() {
    modal().style.display = "flex";
    document.getElementById("login-email").focus();
}

export function closeLoginModal() {
    modal().style.display = "none";
}

export function initLoginModal({ onLogin }) {
    document.getElementById("login-close").addEventListener("click", closeLoginModal);

    document.getElementById("login-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
            const data = await login(
                document.getElementById("login-email").value,
                document.getElementById("login-password").value
            );
            if (data.success && data.user.role === "staff") {
                e.target.reset();
                closeLoginModal();
                onLogin();
            } else {
                alert(data.message || "Invalid staff credentials.");
            }
        } catch (err) {
            alert("Login failed.");
        }
    });
}
