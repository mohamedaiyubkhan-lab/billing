
import React, { useEffect, useMemo, useState } from "react";

import {
    Download,
    CalendarDays,
    RotateCcw,
    Receipt,
    Wallet,
    Clock,
    IndianRupee,
    CheckCircle,
    AlertCircle,
    RefreshCw
} from "lucide-react";

import {
    getData,
    BILLING_KEY,
    REFUND_KEY,
    PAYMENT_KEY
} from "../../utils/storage";

import { formatCurrency } from "../../utils/billingHelpers";
import "../../styles/BillingReports.css";

// Get today's date in local YYYY-MM-DD format.
const getToday = () => {
    const today = new Date();

    return [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
    ].join("-");
};

// Convert dates safely without timezone shifting.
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

// Invoice date.
const getBillDate = (bill) =>
    toDateOnly(
        bill?.date ||
        bill?.invoiceDate ||
        bill?.billDate ||
        bill?.createdAt
    );

// Refund date.
const getRefundDate = (refund) =>
    toDateOnly(
        refund?.date ||
        refund?.processedDate ||
        refund?.refundDate ||
        refund?.createdAt
    );

// Payment transaction date.
const getPaymentDate = (payment) =>
    toDateOnly(
        payment?.date ||
        payment?.paymentDate ||
        payment?.transactionDate ||
        payment?.createdAt
    );

// Invoice amount calculations.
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

// Payment transaction amount.
const getPaymentAmount = (payment) =>
    Math.max(
        0,
        Number(
            payment?.amount ??
            payment?.paymentAmount ??
            payment?.paidAmount ??
            0
        ) || 0
    );

// Approved refund amount.
const getRefundAmount = (refund) =>
    Math.max(0, Number(refund?.amount ?? 0) || 0);

// CSV value escaping.
const escapeCSV = (value) =>
    `"${String(value ?? "").replace(/"/g, '""')}"`;

export default function BillingReports() {
    const [bills, setBills] = useState(() => {
        const data = getData(BILLING_KEY, []);
        return Array.isArray(data) ? data : [];
    });

    const [refunds, setRefunds] = useState(() => {
        const data = getData(REFUND_KEY, []);
        return Array.isArray(data) ? data : [];
    });

    const [payments, setPayments] = useState(() => {
        const data = getData(PAYMENT_KEY, []);
        return Array.isArray(data) ? data : [];
    });

    // Date filter defaults to today.
    const [fromDate, setFromDate] = useState(getToday);
    const [toDate, setToDate] = useState(getToday);

    const today = getToday();

    const invalidDateRange =
        Boolean(fromDate && toDate && fromDate > toDate);

    // Refresh billing, refund and payment records.
    useEffect(() => {
        const refreshData = () => {
            const savedBills = getData(BILLING_KEY, []);
            const savedRefunds = getData(REFUND_KEY, []);
            const savedPayments = getData(PAYMENT_KEY, []);

            setBills(Array.isArray(savedBills) ? savedBills : []);
            setRefunds(Array.isArray(savedRefunds) ? savedRefunds : []);
            setPayments(Array.isArray(savedPayments) ? savedPayments : []);
        };

        window.addEventListener("hospital-data-updated", refreshData);
        window.addEventListener("billing-data-updated", refreshData);
        window.addEventListener("refund-data-updated", refreshData);
        window.addEventListener("storage", refreshData);
        window.addEventListener("focus", refreshData);

        return () => {
            window.removeEventListener("hospital-data-updated", refreshData);
            window.removeEventListener("billing-data-updated", refreshData);
            window.removeEventListener("refund-data-updated", refreshData);
            window.removeEventListener("storage", refreshData);
            window.removeEventListener("focus", refreshData);
        };
    }, []);

    // Valid invoice records.
    const validBills = useMemo(() => {
        return bills.filter(
            (bill) => bill && typeof bill === "object"
        );
    }, [bills]);

    // Apply date filter to invoices.
    const filtered = useMemo(() => {
        if (invalidDateRange) return [];

        return validBills.filter((bill) => {
            const billDate = getBillDate(bill);

            if (!billDate) return false;
            if (fromDate && billDate < fromDate) return false;
            if (toDate && billDate > toDate) return false;

            return true;
        });
    }, [validBills, fromDate, toDate, invalidDateRange]);

    // Filter approved refunds using refund dates.
    const filteredRefunds = useMemo(() => {
        if (invalidDateRange) return [];

        return refunds.filter((refund) => {
            if (!refund || typeof refund !== "object") return false;
            if (refund.status !== "Approved") return false;

            const refundDate = getRefundDate(refund);

            if (!refundDate) return false;
            if (fromDate && refundDate < fromDate) return false;
            if (toDate && refundDate > toDate) return false;

            return true;
        });
    }, [refunds, fromDate, toDate, invalidDateRange]);

    // Summary calculations.
    const total = useMemo(
        () =>
            filtered.reduce(
                (sum, bill) => sum + getTotal(bill),
                0
            ),
        [filtered]
    );

    const collected = useMemo(
        () =>
            filtered.reduce(
                (sum, bill) => sum + getPaid(bill),
                0
            ),
        [filtered]
    );

    const balance = useMemo(
        () =>
            filtered.reduce(
                (sum, bill) => sum + getBalance(bill),
                0
            ),
        [filtered]
    );

    const totalRefunded = useMemo(
        () =>
            filteredRefunds.reduce(
                (sum, refund) => sum + getRefundAmount(refund),
                0
            ),
        [filteredRefunds]
    );

    // Today's actual payment transactions.
    const todayTotalCollection = useMemo(() => {
        return payments.reduce((sum, payment) => {
            if (!payment || typeof payment !== "object") return sum;

            if (getPaymentDate(payment) !== today) return sum;

            return sum + getPaymentAmount(payment);
        }, 0);
    }, [payments, today]);

    // Invoice payment counts.
    const pendingCount = useMemo(
        () =>
            filtered.filter(
                (bill) => getBalance(bill) > 0 && getPaid(bill) === 0
            ).length,
        [filtered]
    );

    const partialCount = useMemo(
        () =>
            filtered.filter(
                (bill) => getPaid(bill) > 0 && getBalance(bill) > 0
            ).length,
        [filtered]
    );

    const paidCount = useMemo(
        () =>
            filtered.filter(
                (bill) =>
                    getTotal(bill) > 0 &&
                    getPaid(bill) >= getTotal(bill)
            ).length,
        [filtered]
    );

    // Department list.
    const departments = useMemo(() => {
        const defaults = [
            "OPD",
            "Laboratory",
            "Radiology",
            "Pharmacy"
        ];

        const actualDepartments = filtered.map(
            (bill) => bill.department || "Other"
        );

        return [
            ...new Set([...defaults, ...actualDepartments])
        ];
    }, [filtered]);

    // Department-wise collected revenue.
    const getDepartmentRevenue = (department) => {
        return filtered
            .filter(
                (bill) =>
                    (bill.department || "Other") === department
            )
            .reduce(
                (sum, bill) => sum + getPaid(bill),
                0
            );
    };

    // Reset date range to today.
    const resetDateFilter = () => {
        const currentDate = getToday();

        setFromDate(currentDate);
        setToDate(currentDate);
    };

    // Export filtered report as CSV.
    const exportReport = () => {
        if (filtered.length === 0) return;

        const refundByInvoice = {};

        filteredRefunds.forEach((refund) => {
            const invoiceId = String(
                refund.invoiceId ??
                refund.billId ??
                refund.billNumber ??
                ""
            );

            refundByInvoice[invoiceId] =
                (refundByInvoice[invoiceId] || 0) +
                getRefundAmount(refund);
        });

        const rows = [
            [
                "Invoice Number",
                "Patient Name",
                "Patient ID",
                "Department",
                "Service",
                "Date",
                "Total Amount",
                "Paid Amount",
                "Outstanding Balance",
                "Approved Refund"
            ],

            ...filtered.map((bill) => {
                const invoiceKeys = [
                    String(bill.id ?? ""),
                    String(bill.billNumber ?? "")
                ];

                const approvedRefund = invoiceKeys.reduce(
                    (sum, key) => sum + (refundByInvoice[key] || 0),
                    0
                );

                return [
                    bill.billNumber || bill.id || "N/A",
                    bill.patientName || "N/A",
                    bill.patientId || "N/A",
                    bill.department || "Other",
                    bill.serviceName || "N/A",
                    getBillDate(bill) || "N/A",
                    getTotal(bill),
                    getPaid(bill),
                    getBalance(bill),
                    approvedRefund
                ];
            })
        ];

        const csv = rows
            .map((row) => row.map(escapeCSV).join(","))
            .join("\n");

        const blob = new Blob(
            ["\uFEFF" + csv],
            { type: "text/csv;charset=utf-8;" }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download =
            `hospital-billing-report-${fromDate || "start"}-to-${toDate || "end"}.csv`;

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(url);
    };

    return (
        <div className="billing-page">

            {/* Page heading */}
            <div className="page-heading">
                <div>
                    <h2>Billing Reports</h2>
                    <p>
                        Analyze hospital revenue and billing transactions.
                    </p>
                </div>

                <button
                    type="button"
                    className="primary-btn"
                    onClick={exportReport}
                    disabled={filtered.length === 0 || invalidDateRange}
                >
                    <Download size={17} />
                    Export Report
                </button>
            </div>

            {/* Date filter panel */}
            <div className="billing-panel billing-date-panel">

                <div className="billing-date-heading">
                    <div>
                        <h3>
                            <CalendarDays size={19} />
                            Filter Records by Date
                        </h3>

                        <p>
                            Select a date range to filter billing reports and summary details.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="billing-date-reset"
                        onClick={resetDateFilter}
                    >
                        <RotateCcw size={15} />
                        Today / Reset
                    </button>
                </div>

                <div className="billing-date-filter">

                    <div className="billing-date-field">
                        <label htmlFor="billing-report-from">
                            From Date
                        </label>

                        <input
                            id="billing-report-from"
                            type="date"
                            value={fromDate}
                            max={toDate || undefined}
                            onChange={(e) => setFromDate(e.target.value)}
                        />
                    </div>

                    <div className="billing-date-field">
                        <label htmlFor="billing-report-to">
                            To Date
                        </label>

                        <input
                            id="billing-report-to"
                            type="date"
                            value={toDate}
                            min={fromDate || undefined}
                            onChange={(e) => setToDate(e.target.value)}
                        />
                    </div>

                </div>

                {invalidDateRange && (
                    <p className="billing-date-error">
                        From Date cannot be later than To Date.
                        Please select a valid date range.
                    </p>
                )}

            </div>

            {/* Summary cards */}
            <div className="stats-grid">

                <div className="report-card">
                    <div className="report-card-icon blue">
                        <Receipt size={20} />
                    </div>
                    <div>
                        <span>Total Billing</span>
                        <h2>{formatCurrency(total)}</h2>
                        <p>Invoice value in selected date range</p>
                    </div>
                </div>

                <div className="report-card">
                    <div className="report-card-icon green">
                        <Wallet size={20} />
                    </div>
                    <div>
                        <span>Net Collected</span>
                        <h2>{formatCurrency(collected)}</h2>
                        <p>Paid amount for filtered invoices</p>
                    </div>
                </div>

                <div className="report-card">
                    <div className="report-card-icon orange">
                        <Clock size={20} />
                    </div>
                    <div>
                        <span>Outstanding Balance</span>
                        <h2>{formatCurrency(balance)}</h2>
                        <p>Remaining invoice balance</p>
                    </div>
                </div>

                <div className="report-card">
                    <div className="report-card-icon purple">
                        <Receipt size={20} />
                    </div>
                    <div>
                        <span>Total Invoices</span>
                        <h2>{filtered.length}</h2>
                        <p>Invoices in selected date range</p>
                    </div>
                </div>

                <div className="report-card">
                    <div className="report-card-icon red">
                        <RefreshCw size={20} />
                    </div>
                    <div>
                        <span>Approved Refunds</span>
                        <h2>{formatCurrency(totalRefunded)}</h2>
                        <p>Approved refunds in selected date range</p>
                    </div>
                </div>

                <div className="report-card">
                    <div className="report-card-icon green">
                        <CheckCircle size={20} />
                    </div>
                    <div>
                        <span>Paid Invoices</span>
                        <h2>{paidCount}</h2>
                        <p>Fully paid invoices</p>
                    </div>
                </div>

                <div className="report-card">
                    <div className="report-card-icon orange">
                        <Clock size={20} />
                    </div>
                    <div>
                        <span>Partial Invoices</span>
                        <h2>{partialCount}</h2>
                        <p>Partially paid invoices</p>
                    </div>
                </div>

                <div className="report-card">
                    <div className="report-card-icon red">
                        <AlertCircle size={20} />
                    </div>
                    <div>
                        <span>Pending Invoices</span>
                        <h2>{pendingCount}</h2>
                        <p>Invoices with no payment</p>
                    </div>
                </div>

                <div className="report-card report-today-collection">
                    <div className="report-card-icon today">
                        <IndianRupee size={20} />
                    </div>
                    <div>
                        <span>Today's Total Collection</span>
                        <h2>{formatCurrency(todayTotalCollection)}</h2>
                        <p>Actual payments received today</p>
                    </div>
                </div>

            </div>

            {/* Department-wise revenue */}
            <div className="billing-panel">

                <h3>Department-wise Revenue</h3>

                {departments.map((dept) => {
                    const amount = getDepartmentRevenue(dept);

                    const percentage = collected > 0
                        ? Math.min((amount / collected) * 100, 100)
                        : 0;

                    return (
                        <div className="revenue-row" key={dept}>

                            <div className="revenue-info">
                                <strong>{dept}</strong>
                                <span>{formatCurrency(amount)}</span>
                            </div>

                            <div className="revenue-track">
                                <div
                                    className="revenue-fill"
                                    style={{
                                        width: `${percentage}%`
                                    }}
                                />
                            </div>

                        </div>
                    );
                })}

            </div>

            {/* Report details */}
            <div className="billing-panel">

                <h3>Billing Report Details</h3>

                <div className="table-wrapper">
                    <table className="billing-table">

                        <thead>
                            <tr>
                                <th>Invoice</th>
                                <th>Patient</th>
                                <th>Department</th>
                                <th>Date</th>
                                <th>Total</th>
                                <th>Paid</th>
                                <th>Balance</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filtered.length > 0 ? (
                                filtered.map((bill, index) => (
                                    <tr
                                        key={
                                            bill.id ??
                                            bill.billNumber ??
                                            index
                                        }
                                    >
                                        <td>
                                            {bill.billNumber || bill.id || "N/A"}
                                        </td>

                                        <td>
                                            {bill.patientName || "N/A"}
                                        </td>

                                        <td>
                                            {bill.department || "Other"}
                                        </td>

                                        <td>
                                            {getBillDate(bill) || "N/A"}
                                        </td>

                                        <td>
                                            {formatCurrency(getTotal(bill))}
                                        </td>

                                        <td>
                                            {formatCurrency(getPaid(bill))}
                                        </td>

                                        <td>
                                            {formatCurrency(getBalance(bill))}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="7">
                                        <div className="billing-report-empty">
                                            <Receipt size={32} />

                                            <strong>
                                                {invalidDateRange
                                                    ? "Invalid Date Range"
                                                    : "No Billing Records Found"}
                                            </strong>

                                            <span>
                                                {invalidDateRange
                                                    ? "Please select a valid From Date and To Date."
                                                    : "No invoices were found in the selected date range."}
                                            </span>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>

                    </table>
                </div>

                <div className="billing-report-footer">
                    <span>
                        Showing {filtered.length} of {validBills.length} invoices
                    </span>

                    <span>
                        Total Billing: {formatCurrency(total)}
                    </span>
                </div>

            </div>

        </div>
    );
}
