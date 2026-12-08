
import React from "react";
import {
    LayoutDashboard,
    Stethoscope,
    TestTube,
    Scan,
    Pill,
    Wallet,
    Clock,
    Receipt,
    ChartColumn,
    LogOut
} from "lucide-react";
import "../styles/Sidebar.css";

const menuItems = [
    { name: "Billing Dashboard", icon: LayoutDashboard },
    { name: "OPD Billing", icon: Stethoscope },
    { name: "Laboratory Billing", icon: TestTube },
    { name: "Radiology Billing", icon: Scan },
    { name: "Pharmacy Billing", icon: Pill },
    { name: "Payment Collection", icon: Wallet },
    // { name: "Pending Bills", icon: Clock },
    { name: "Invoice / Receipt", icon: Receipt },
    { name: "Billing Reports", icon: ChartColumn }
];

export default function Sidebar({ activePage, setActivePage }) {

    const handleLogout = () => {
        const confirmLogout = window.confirm(
            "Are you sure you want to logout?"
        );

        if (confirmLogout) {
            localStorage.removeItem("billingUser");
            localStorage.removeItem("billingAuth");
            sessionStorage.clear();
            window.location.href = "http://localhost:5174/";
        }
    };

    return (
        <aside className="sidebar">

            {/* BRAND */}
            <div className="sidebar-brand">
                <div className="brand-icon">H</div>

                <div>
                    <h2>Hospital</h2>
                    <span>Billing System</span>
                </div>
            </div>
            {/* </div> */}
            {/* MENU HEADING */}
            <p className="menu-heading">BILLING MENU</p>

            {/* NAVIGATION */}
            <nav className="sidebar-navigation">
                {menuItems.map((item) => {
                    const Icon = item.icon;
                    const handleLogout = () => {
                        const confirmLogout = window.confirm(
                            "Are you sure you want to logout?"
                        );

                        if (confirmLogout) {
                            window.location.href = "http://localhost:5174/";
                        }
                    };

                    return (
                        <button
                            key={item.name}
                            type="button"
                            className={`sidebar-link ${activePage === item.name ? "active" : ""
                                }`}
                            onClick={() => setActivePage(item.name)}
                        >
                            <Icon size={19} />
                            <span>{item.name}</span>
                        </button>
                    );
                })}

            </nav>
            {/* </div> */}
            <button
                type="button"
                className="nav-item logout-item"
                onClick={handleLogout}
            >
                {/* <LogOut size={19} /> */}
                <span>Logout</span>
            </button>


        </aside>
    );
}
