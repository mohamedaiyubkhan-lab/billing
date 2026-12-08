
import React, { useEffect, useMemo, useState } from "react";

import {
    Search,
    Clock,
    Receipt,
    Wallet,
    AlertCircle,
    CheckCircle,
    IndianRupee,
    CreditCard,
    CalendarDays,
    RotateCcw
} from "lucide-react";

import { getData, BILLING_KEY } from "../../utils/storage";
import { formatCurrency } from "../../utils/billingHelpers";
import "../../styles/PendingBills.css";

const getToday = () => {
    const today = new Date();

    return [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
    ].join("-");
};

const toDateOnly = (value) => {
    if (!value) return "";

    const text = String(value).trim();

    const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (isoMatch) {
        return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    }

    const indianMatch = text.match(/^(\d{2})[/. -](\d{2})[/. -](\d{4})/);

    if (indianMatch) {
        return `${indianMatch[3]}-${indianMatch[2]}-${indianMatch[1]}`;
    }

    const parsed = new Date(value);

    if (Number.isNaN(parsed.getTime())) return "";

    return [
        parsed.getFullYear(),
        String(parsed.getMonth() + 1).padStart(2, "0"),
        String(parsed.getDate()).padStart(2, "0")
    ].join("-");
};

const getBillDate = (bill) =>
    toDateOnly(
        bill?.date ||
        bill?.invoiceDate ||
        bill?.billDate ||
        bill?.createdAt
    );

const isWithinDateRange = (bill, fromDate, toDate) => {
    const billDate = getBillDate(bill);

    if (!billDate) return false;
    if (fromDate && billDate < fromDate) return false;
    if (toDate && billDate > toDate) return false;

    return true;
};

const getTotal = (bill) =>
    Math.max(
        0,
        Number(bill?.amount ?? bill?.totalAmount ?? 0) || 0
    );

const getPaid = (bill) =>
    Math.min(
        getTotal(bill),
        Math.max(
            0,
            Number(bill?.paidAmount ?? bill?.paid ?? 0) || 0
        )
    );

const getBalance = (bill) =>
    Math.max(0, getTotal(bill) - getPaid(bill));

const getStatus = (bill) => {
    const total = getTotal(bill);
    const paid = getPaid(bill);

    if (total > 0 && paid >= total) return "Paid";
    if (paid > 0) return "Partial";

    return "Pending";
};

export default function PendingBills({ onNavigate }) {
    const [bills, setBills] = useState(() => {
        const data = getData(BILLING_KEY, []);
        return Array.isArray(data) ? data : [];
    });

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");

    const [fromDate, setFromDate] = useState(getToday);
    const [toDate, setToDate] = useState(getToday);

    // Refresh billing records when another module updates the ledger.
    useEffect(() => {
        const refreshBills = () => {
            const data = getData(BILLING_KEY, []);
            setBills(Array.isArray(data) ? data : []);
        };

        window.addEventListener("hospital-data-updated", refreshBills);
        window.addEventListener("billing-data-updated", refreshBills);
        window.addEventListener("storage", refreshBills);
        window.addEventListener("focus", refreshBills);

        return () => {
            window.removeEventListener("hospital-data-updated", refreshBills);
            window.removeEventListener("billing-data-updated", refreshBills);
            window.removeEventListener("storage", refreshBills);
            window.removeEventListener("focus", refreshBills);
        };
    }, []);

    const invalidDateRange =
        Boolean(fromDate && toDate && fromDate > toDate);

    // Outstanding invoices only.
    const pendingBills = useMemo(() => {
        return bills.filter(
            (bill) =>
                bill &&
                typeof bill === "object" &&
                getBalance(bill) > 0
        );
    }, [bills]);

    // Apply selected date range.
    const dateFilteredBills = useMemo(() => {
        if (invalidDateRange) return [];

        return pendingBills.filter((bill) =>
            isWithinDateRange(bill, fromDate, toDate)
        );
    }, [pendingBills, fromDate, toDate, invalidDateRange]);

    // Summary calculations.
    const totalPending = useMemo(
        () =>
            dateFilteredBills.reduce(
                (sum, bill) => sum + getBalance(bill),
                0
            ),
        [dateFilteredBills]
    );

    const totalBilled = useMemo(
        () =>
            dateFilteredBills.reduce(
                (sum, bill) => sum + getTotal(bill),
                0
            ),
        [dateFilteredBills]
    );

    const totalPaid = useMemo(
        () =>
            dateFilteredBills.reduce(
                (sum, bill) => sum + getPaid(bill),
                0
            ),
        [dateFilteredBills]
    );

    const pendingCount = useMemo(
        () =>
            dateFilteredBills.filter(
                (bill) => getStatus(bill) === "Pending"
            ).length,
        [dateFilteredBills]
    );

    const partialCount = useMemo(
        () =>
            dateFilteredBills.filter(
                (bill) => getStatus(bill) === "Partial"
            ).length,
        [dateFilteredBills]
    );

    // Search and status filters.
    const filteredBills = useMemo(() => {
        const query = search.trim().toLowerCase();

        return dateFilteredBills.filter((bill) => {
            const matchesSearch = [
                bill.billNumber,
                bill.patientName,
                bill.patientId,
                bill.department,
                bill.serviceName
            ].some((value) =>
                String(value || "").toLowerCase().includes(query)
            );

            const matchesStatus =
                statusFilter === "All" ||
                getStatus(bill) === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [dateFilteredBills, search, statusFilter]);

    const resetDateFilter = () => {
        const today = getToday();

        setFromDate(today);
        setToDate(today);
    };

    const openPaymentCollection = () => {
        if (typeof onNavigate === "function") {
            onNavigate("Payment Collection");
        }
    };

    return (
        <div className="pending-page">

            {/* Page heading */}
            <div className="pending-page-heading">
                <div>
                    <h1>Pending Bills</h1>
                    <p>
                        Track outstanding patient invoices and manage pending payments.
                    </p>
                </div>

                <button
                    type="button"
                    className="pending-primary-btn"
                    onClick={openPaymentCollection}
                >
                    <CreditCard size={17} />
                    Collect Payment
                </button>
            </div>

            {/* Date filter panel */}
            <div className="pending-panel pending-date-panel">

                <div className="pending-panel-heading">
                    <div>
                        <h2>
                            <CalendarDays size={19} />
                            Filter Records by Date
                        </h2>

                        <p>
                            Select a date range to view outstanding invoices.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="pending-date-reset"
                        onClick={resetDateFilter}
                    >
                        <RotateCcw size={15} />
                        Today / Reset
                    </button>
                </div>

                <div className="pending-date-filter">

                    <div className="pending-date-field">
                        <label htmlFor="pending-from-date">
                            From Date
                        </label>

                        <input
                            id="pending-from-date"
                            type="date"
                            value={fromDate}
                            max={toDate || undefined}
                            onChange={(e) => setFromDate(e.target.value)}
                        />
                    </div>

                    <div className="pending-date-field">
                        <label htmlFor="pending-to-date">
                            To Date
                        </label>

                        <input
                            id="pending-to-date"
                            type="date"
                            value={toDate}
                            min={fromDate || undefined}
                            onChange={(e) => setToDate(e.target.value)}
                        />
                    </div>

                </div>

                {invalidDateRange && (
                    <p className="pending-date-error">
                        From Date cannot be later than To Date.
                        Please select a valid date range.
                    </p>
                )}
            </div>

            {/* Summary cards */}
            <div className="pending-summary-grid">

                <div className="pending-summary-card">
                    <div className="pending-icon blue">
                        <Receipt size={21} />
                    </div>

                    <div>
                        <span>Outstanding Bills</span>
                        <h2>{dateFilteredBills.length}</h2>
                        <p>Unpaid and partially paid invoices</p>
                    </div>
                </div>

                <div className="pending-summary-card">
                    <div className="pending-icon orange">
                        <IndianRupee size={21} />
                    </div>

                    <div>
                        <span>Pending Amount</span>
                        <h2>{formatCurrency(totalPending)}</h2>
                        <p>Total outstanding balance</p>
                    </div>
                </div>

                <div className="pending-summary-card">
                    <div className="pending-icon green">
                        <Wallet size={21} />
                    </div>

                    <div>
                        <span>Amount Already Paid</span>
                        <h2>{formatCurrency(totalPaid)}</h2>
                        <p>Collected against these bills</p>
                    </div>
                </div>

                <div className="pending-summary-card">
                    <div className="pending-icon purple">
                        <Clock size={21} />
                    </div>

                    <div>
                        <span>Partial Payments</span>
                        <h2>{partialCount}</h2>
                        <p>Invoices with remaining balance</p>
                    </div>
                </div>

            </div>

            {/* Outstanding invoices */}
            <div className="pending-panel">

                <div className="pending-panel-heading">
                    <div>
                        <h2>Outstanding Invoice Management</h2>
                        <p>
                            Current unpaid and partially paid patient invoices.
                        </p>
                    </div>

                    <div className="pending-table-tools">

                        <div className="pending-search">
                            <Search size={17} />

                            <input
                                type="text"
                                placeholder="Search patient or invoice..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>

                        <select
                            className="pending-filter"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <option value="All">All Status</option>
                            <option value="Pending">Pending</option>
                            <option value="Partial">Partial</option>
                        </select>

                    </div>
                </div>

                <div className="pending-table-wrap">
                    <table className="pending-table">

                        <thead>
                            <tr>
                                <th>Invoice No.</th>
                                <th>Patient Details</th>
                                <th>Department</th>
                                <th>Total Amount</th>
                                <th>Paid Amount</th>
                                <th>Balance</th>
                                <th>Payment Status</th>
                                <th>Date</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredBills.length > 0 ? (
                                filteredBills.map((bill, index) => {
                                    const status = getStatus(bill);

                                    return (
                                        <tr key={bill.id || bill.billNumber || index}>
                                            <td>
                                                <strong>
                                                    {bill.billNumber || "N/A"}
                                                </strong>
                                            </td>

                                            <td>
                                                <div className="pending-patient">
                                                    <strong>
                                                        {bill.patientName || "Unknown Patient"}
                                                    </strong>
                                                    <span>
                                                        {bill.patientId || "N/A"}
                                                    </span>
                                                </div>
                                            </td>

                                            <td>
                                                {bill.department || "Other"}
                                            </td>

                                            <td>
                                                {formatCurrency(getTotal(bill))}
                                            </td>

                                            <td>
                                                {formatCurrency(getPaid(bill))}
                                            </td>

                                            <td>
                                                <strong className="pending-balance">
                                                    {formatCurrency(getBalance(bill))}
                                                </strong>
                                            </td>

                                            <td>
                                                <span
                                                    className={`pending-status ${status.toLowerCase()}`}
                                                >
                                                    {status === "Pending" ? (
                                                        <AlertCircle size={13} />
                                                    ) : (
                                                        <Clock size={13} />
                                                    )}

                                                    {status}
                                                </span>
                                            </td>

                                            <td>
                                                {getBillDate(bill) || "N/A"}
                                            </td>

                                            <td>
                                                <button
                                                    type="button"
                                                    className="pending-collect-btn"
                                                    onClick={openPaymentCollection}
                                                >
                                                    Collect
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan="9">
                                        <div className="pending-empty">
                                            <CheckCircle size={35} />

                                            <strong>
                                                {invalidDateRange
                                                    ? "Invalid Date Range"
                                                    : dateFilteredBills.length === 0
                                                        ? "No Outstanding Bills"
                                                        : "No Matching Bills Found"}
                                            </strong>

                                            <span>
                                                {invalidDateRange
                                                    ? "Please select a valid From Date and To Date."
                                                    : dateFilteredBills.length === 0
                                                        ? "No outstanding invoices were found in the selected date range."
                                                        : "Try changing your search or status filter."}
                                            </span>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>

                    </table>
                </div>

                <div className="pending-table-footer">
                    <span>
                        Showing {filteredBills.length} of {dateFilteredBills.length} outstanding invoices
                    </span>

                    <span>
                        Pending: {pendingCount} | Partial: {partialCount}
                    </span>
                </div>

            </div>

            {/* Bottom summary */}
            <div className="pending-bottom-summary">

                <div>
                    <span>Total Outstanding Invoice Value</span>
                    <strong>{formatCurrency(totalBilled)}</strong>
                </div>

                <div>
                    <span>Amount Collected</span>
                    <strong>{formatCurrency(totalPaid)}</strong>
                </div>

                <div>
                    <span>Remaining Balance</span>
                    <strong className="pending-highlight">
                        {formatCurrency(totalPending)}
                    </strong>
                </div>

            </div>

        </div>
    );
}
