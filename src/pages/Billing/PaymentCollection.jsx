
import React, { useEffect, useMemo, useState } from "react";
import {
    Search,
    Wallet,
    Clock,
    CheckCircle,
    Receipt,
    CreditCard,
    IndianRupee,
    X,
    CalendarDays,
    RotateCcw
} from "lucide-react";

import {
    getData,
    saveData,
    BILLING_KEY,
    PAYMENT_KEY
} from "../../utils/storage";

import { paymentMethods } from "../../data/billingData";
import { formatCurrency } from "../../utils/billingHelpers";
import "../../styles/PaymentCollection.css";

const METHODS = Array.isArray(paymentMethods) && paymentMethods.length
    ? paymentMethods
    : ["Cash", "UPI", "Credit Card", "Debit Card", "Net Banking", "Cheque"];

const getToday = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
};

// Parse dates without shifting ISO date-only values because of timezone.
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

    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const day = String(parsed.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
};

const getRecordDate = (record, type = "bill") => {
    if (type === "payment") {
        return toDateOnly(
            record?.date ||
            record?.paymentDate ||
            record?.createdAt ||
            record?.transactionDate
        );
    }

    return toDateOnly(
        record?.date ||
        record?.invoiceDate ||
        record?.billDate ||
        record?.createdAt
    );
};

const isWithinDateRange = (record, fromDate, toDate, type = "bill") => {
    const recordDate = getRecordDate(record, type);

    if (!recordDate) return false;

    if (fromDate && recordDate < fromDate) return false;
    if (toDate && recordDate > toDate) return false;

    return true;
};

const getAmount = (bill) =>
    Math.max(0, Number(bill?.amount ?? bill?.totalAmount ?? 0) || 0);

const getPaid = (bill) =>
    Math.min(
        getAmount(bill),
        Math.max(0, Number(bill?.paidAmount ?? bill?.paid ?? 0) || 0)
    );

const getBalance = (bill) =>
    Math.max(0, getAmount(bill) - getPaid(bill));

const getStatus = (bill) => {
    const total = getAmount(bill);
    const paid = getPaid(bill);

    if (total > 0 && paid >= total) return "Paid";
    if (paid > 0) return "Partial";

    return "Pending";
};

export default function PaymentCollection() {
    const [bills, setBills] = useState(() => {
        const data = getData(BILLING_KEY, []);
        return Array.isArray(data) ? data : [];
    });

    const [payments, setPayments] = useState(() => {
        const data = getData(PAYMENT_KEY, []);
        return Array.isArray(data) ? data : [];
    });

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");

    const [fromDate, setFromDate] = useState(getToday);
    const [toDate, setToDate] = useState(getToday);

    const [showForm, setShowForm] = useState(false);
    const [selectedBillId, setSelectedBillId] = useState("");
    const [paymentAmount, setPaymentAmount] = useState("");
    const [paymentMethod, setPaymentMethod] = useState("Cash");
    const [referenceNumber, setReferenceNumber] = useState("");

    // Refresh data when another billing module updates records.
    useEffect(() => {
        const refreshData = () => {
            const billData = getData(BILLING_KEY, []);
            const paymentData = getData(PAYMENT_KEY, []);

            setBills(Array.isArray(billData) ? billData : []);
            setPayments(Array.isArray(paymentData) ? paymentData : []);
        };

        window.addEventListener("hospital-data-updated", refreshData);
        window.addEventListener("billing-data-updated", refreshData);
        window.addEventListener("storage", refreshData);
        window.addEventListener("focus", refreshData);

        return () => {
            window.removeEventListener("hospital-data-updated", refreshData);
            window.removeEventListener("billing-data-updated", refreshData);
            window.removeEventListener("storage", refreshData);
            window.removeEventListener("focus", refreshData);
        };
    }, []);

    const validBills = useMemo(
        () => bills.filter((bill) => bill && typeof bill === "object"),
        [bills]
    );

    const validPayments = useMemo(
        () => payments.filter(
            (payment) => payment && typeof payment === "object"
        ),
        [payments]
    );

    const invalidDateRange =
        Boolean(fromDate && toDate && fromDate > toDate);

    // Apply date filter to invoice records.
    const dateFilteredBills = useMemo(() => {
        if (invalidDateRange) return [];

        return validBills.filter((bill) =>
            isWithinDateRange(bill, fromDate, toDate, "bill")
        );
    }, [validBills, fromDate, toDate, invalidDateRange]);

    // Apply date filter to payment transactions.
    const dateFilteredPayments = useMemo(() => {
        if (invalidDateRange) return [];

        return validPayments.filter((payment) =>
            isWithinDateRange(payment, fromDate, toDate, "payment")
        );
    }, [validPayments, fromDate, toDate, invalidDateRange]);

    // Summary cards use the date-filtered records.
    const totalBilled = useMemo(
        () => dateFilteredBills.reduce(
            (sum, bill) => sum + getAmount(bill),
            0
        ),
        [dateFilteredBills]
    );

    const totalCollected = useMemo(
        () => dateFilteredBills.reduce(
            (sum, bill) => sum + getPaid(bill),
            0
        ),
        [dateFilteredBills]
    );

    const totalPending = useMemo(
        () => dateFilteredBills.reduce(
            (sum, bill) => sum + getBalance(bill),
            0
        ),
        [dateFilteredBills]
    );

    const totalTransactions = dateFilteredPayments.length;

    // Outstanding invoices for the collection form.
    // This list is independent of the dashboard date filter.
    const pendingBills = useMemo(
        () => validBills.filter((bill) => getBalance(bill) > 0),
        [validBills]
    );

    // Search and status filters are applied after date filtering.
    const filteredBills = useMemo(() => {
        const query = search.trim().toLowerCase();

        return dateFilteredBills.filter((bill) => {
            const status = getStatus(bill);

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
                statusFilter === "All" || status === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [dateFilteredBills, search, statusFilter]);

    const selectedBill = validBills.find(
        (bill) => String(bill.id) === String(selectedBillId)
    );

    const resetDateFilter = () => {
        const today = getToday();

        setFromDate(today);
        setToDate(today);
    };

    const resetForm = () => {
        setSelectedBillId("");
        setPaymentAmount("");
        setPaymentMethod("Cash");
        setReferenceNumber("");
        setShowForm(false);
    };

    const handleBillChange = (e) => {
        const id = e.target.value;

        setSelectedBillId(id);

        const bill = validBills.find(
            (item) => String(item.id) === String(id)
        );

        setPaymentAmount(bill ? String(getBalance(bill)) : "");
    };

    const handlePaymentSubmit = (e) => {
        e.preventDefault();

        if (!selectedBill) {
            alert("Please select an invoice.");
            return;
        }

        // Read the latest records before updating.
        const storedBills = getData(BILLING_KEY, []);
        const currentBills = Array.isArray(storedBills)
            ? storedBills
            : [];

        const currentBill = currentBills.find(
            (bill) => String(bill.id) === String(selectedBill.id)
        );

        if (!currentBill) {
            alert("This invoice no longer exists. Please refresh the page.");
            return;
        }

        const amount = Number(paymentAmount);
        const balance = getBalance(currentBill);

        if (!Number.isFinite(amount) || amount <= 0) {
            alert("Please enter a valid payment amount.");
            return;
        }

        if (amount > balance) {
            alert(
                `Payment cannot exceed the outstanding balance of ${formatCurrency(balance)}.`
            );
            return;
        }

        if (!METHODS.includes(paymentMethod)) {
            alert("Please select a valid payment method.");
            return;
        }

        const now = new Date().toISOString();
        const newPaidAmount = getPaid(currentBill) + amount;
        const total = getAmount(currentBill);

        const newStatus =
            newPaidAmount >= total
                ? "Paid"
                : newPaidAmount > 0
                    ? "Partial"
                    : "Pending";

        const updatedBills = currentBills.map((bill) => {
            if (String(bill.id) !== String(currentBill.id)) {
                return bill;
            }

            return {
                ...bill,
                amount: total,
                totalAmount: total,
                paidAmount: newPaidAmount,
                pendingAmount: Math.max(0, total - newPaidAmount),
                paymentMethod,
                paymentStatus: newStatus,
                status: newStatus,
                lastPaymentDate: now
            };
        });

        const storedPayments = getData(PAYMENT_KEY, []);
        const currentPayments = Array.isArray(storedPayments)
            ? storedPayments
            : [];

        const newPayment = {
            id: `PAY-${Date.now()}`,
            billId: currentBill.id,
            billNumber: currentBill.billNumber || "N/A",
            patientName: currentBill.patientName || "Unknown Patient",
            patientId: currentBill.patientId || "N/A",
            department: currentBill.department || "N/A",
            amount,
            paymentMethod,
            referenceNumber: referenceNumber.trim(),
            date: now,
            status: "Completed"
        };

        const updatedPayments = [newPayment, ...currentPayments];

        // Save invoice balances and payment history.
        const billsSaved = saveData(BILLING_KEY, updatedBills);

        if (!billsSaved) {
            alert("Unable to update the invoice. No payment was recorded.");
            return;
        }

        const paymentsSaved = saveData(PAYMENT_KEY, updatedPayments);

        if (!paymentsSaved) {
            alert(
                "The invoice was updated, but payment history could not be saved. Please check the records before retrying."
            );

            const latestBills = getData(BILLING_KEY, []);
            setBills(Array.isArray(latestBills) ? latestBills : []);

            return;
        }

        setBills(updatedBills);
        setPayments(updatedPayments);

        window.dispatchEvent(new Event("billing-data-updated"));
        window.dispatchEvent(new Event("hospital-data-updated"));

        alert("Payment collected successfully.");
        resetForm();
    };

    return (
        <div className="payment-page">

            {/* Page heading */}
            <div className="payment-page-heading">
                <div>
                    <h1>Payment Collection</h1>
                    <p>
                        Collect patient payments and manage outstanding invoices.
                    </p>
                </div>

                <button
                    type="button"
                    className="payment-primary-btn"
                    onClick={() => setShowForm((prev) => !prev)}
                >
                    {showForm ? <X size={17} /> : <IndianRupee size={17} />}
                    {showForm ? "Close Form" : "Collect Payment"}
                </button>
            </div>

            {/* Date filter */}
            <div
                className="payment-panel"
                style={{ marginBottom: "20px" }}
            >
                <div className="payment-panel-heading">
                    <div>
                        <h2>
                            <CalendarDays
                                size={19}
                                style={{
                                    verticalAlign: "middle",
                                    marginRight: "8px"
                                }}
                            />
                            Filter Records by Date
                        </h2>
                        <p>
                            Select a date range to filter invoices, transactions,
                            and summary details.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="payment-cancel-btn"
                        onClick={resetDateFilter}
                    >
                        <RotateCcw size={16} />
                        Today / Reset
                    </button>
                </div>

                <div className="payment-form-grid">
                    <div className="payment-field">
                        <label>From Date</label>
                        <input
                            type="date"
                            value={fromDate}
                            max={toDate || undefined}
                            onChange={(e) => setFromDate(e.target.value)}
                        />
                    </div>

                    <div className="payment-field">
                        <label>To Date</label>
                        <input
                            type="date"
                            value={toDate}
                            min={fromDate || undefined}
                            onChange={(e) => setToDate(e.target.value)}
                        />
                    </div>
                </div>

                {invalidDateRange && (
                    <p
                        style={{
                            color: "#dc2626",
                            marginTop: "12px",
                            fontSize: "14px",
                            fontWeight: 600
                        }}
                    >
                        From Date cannot be later than To Date. Please select a
                        valid date range.
                    </p>
                )}
            </div>

            {/* Summary cards */}
            <div className="payment-summary-grid">

                <div className="payment-summary-card">
                    <div className="payment-summary-icon blue">
                        <Receipt size={21} />
                    </div>
                    <div>
                        <span>Total Billed</span>
                        <h2>{formatCurrency(totalBilled)}</h2>
                        <p>Invoices in selected date range</p>
                    </div>
                </div>

                <div className="payment-summary-card">
                    <div className="payment-summary-icon green">
                        <Wallet size={21} />
                    </div>
                    <div>
                        <span>Total Collected</span>
                        <h2>{formatCurrency(totalCollected)}</h2>
                        <p>Collected amount for filtered invoices</p>
                    </div>
                </div>

                <div className="payment-summary-card">
                    <div className="payment-summary-icon orange">
                        <Clock size={21} />
                    </div>
                    <div>
                        <span>Pending Amount</span>
                        <h2>{formatCurrency(totalPending)}</h2>
                        <p>Outstanding balance of filtered invoices</p>
                    </div>
                </div>

                <div className="payment-summary-card">
                    <div className="payment-summary-icon purple">
                        <CheckCircle size={21} />
                    </div>
                    <div>
                        <span>Transactions</span>
                        <h2>{totalTransactions}</h2>
                        <p>Payments in selected date range</p>
                    </div>
                </div>

            </div>

            {/* Payment form */}
            {showForm && (
                <div className="payment-panel">
                    <div className="payment-panel-heading">
                        <div>
                            <h2>Collect New Payment</h2>
                            <p>
                                Select an outstanding invoice and enter the payment details.
                            </p>
                        </div>
                        <CreditCard size={23} />
                    </div>

                    {pendingBills.length === 0 ? (
                        <div className="payment-empty">
                            <CheckCircle size={30} />
                            <strong>No outstanding invoices</strong>
                            <span>
                                There are currently no bills awaiting payment.
                            </span>
                        </div>
                    ) : (
                        <form onSubmit={handlePaymentSubmit}>
                            <div className="payment-form-grid">

                                <div className="payment-field">
                                    <label>Select Invoice *</label>
                                    <select
                                        value={selectedBillId}
                                        onChange={handleBillChange}
                                        required
                                    >
                                        <option value="">Select an invoice</option>

                                        {pendingBills.map((bill, index) => (
                                            <option
                                                key={bill.id || index}
                                                value={bill.id}
                                            >
                                                {bill.billNumber || "Invoice"} -{" "}
                                                {bill.patientName || "Unknown Patient"} -{" "}
                                                {bill.department || "Department"} - Balance:{" "}
                                                {formatCurrency(getBalance(bill))}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="payment-field">
                                    <label>Patient Name</label>
                                    <input
                                        value={selectedBill?.patientName || ""}
                                        placeholder="Patient name"
                                        readOnly
                                    />
                                </div>

                                <div className="payment-field">
                                    <label>Patient ID</label>
                                    <input
                                        value={selectedBill?.patientId || ""}
                                        placeholder="Patient ID"
                                        readOnly
                                    />
                                </div>

                                <div className="payment-field">
                                    <label>Department</label>
                                    <input
                                        value={selectedBill?.department || ""}
                                        placeholder="Department"
                                        readOnly
                                    />
                                </div>

                                <div className="payment-field">
                                    <label>Outstanding Balance</label>
                                    <input
                                        value={
                                            selectedBill
                                                ? formatCurrency(getBalance(selectedBill))
                                                : ""
                                        }
                                        placeholder="Select invoice first"
                                        readOnly
                                    />
                                </div>

                                <div className="payment-field">
                                    <label>Payment Amount (₹) *</label>
                                    <input
                                        type="number"
                                        min="0.01"
                                        max={
                                            selectedBill
                                                ? getBalance(selectedBill)
                                                : undefined
                                        }
                                        step="0.01"
                                        value={paymentAmount}
                                        onChange={(e) =>
                                            setPaymentAmount(e.target.value)
                                        }
                                        placeholder="Enter payment amount"
                                        required
                                    />
                                </div>

                                <div className="payment-field">
                                    <label>Payment Method *</label>
                                    <select
                                        value={paymentMethod}
                                        onChange={(e) =>
                                            setPaymentMethod(e.target.value)
                                        }
                                        required
                                    >
                                        {METHODS.map((method) => (
                                            <option key={method} value={method}>
                                                {method}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="payment-field">
                                    <label>Transaction Reference</label>
                                    <input
                                        value={referenceNumber}
                                        onChange={(e) =>
                                            setReferenceNumber(e.target.value)
                                        }
                                        placeholder="Transaction reference (optional)"
                                    />
                                </div>

                            </div>

                            <div className="payment-form-actions">
                                <button
                                    type="button"
                                    className="payment-cancel-btn"
                                    onClick={resetForm}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="payment-primary-btn"
                                >
                                    <CheckCircle size={17} />
                                    Confirm Payment
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            )}

            {/* Invoice payment list */}
            <div className="payment-panel">
                <div className="payment-panel-heading payment-table-heading">
                    <div>
                        <h2>Invoice Payments</h2>
                        <p>
                            Current payment status of invoices in the selected date range.
                        </p>
                    </div>

                    <div className="payment-table-tools">
                        <div className="payment-search">
                            <Search size={17} />
                            <input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search patient or invoice..."
                            />
                        </div>

                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="payment-filter"
                        >
                            <option value="All">All Status</option>
                            <option value="Paid">Paid</option>
                            <option value="Partial">Partial</option>
                            <option value="Pending">Pending</option>
                        </select>
                    </div>
                </div>

                <div className="payment-table-wrap">
                    <table className="payment-table">
                        <thead>
                            <tr>
                                <th>Invoice No.</th>
                                <th>Patient</th>
                                <th>Department</th>
                                <th>Total Amount</th>
                                <th>Paid Amount</th>
                                <th>Balance</th>
                                <th>Payment Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredBills.length > 0 ? (
                                filteredBills.map((bill, index) => {
                                    const status = getStatus(bill);
                                    const statusClass = status.toLowerCase();

                                    return (
                                        <tr key={bill.id || index}>
                                            <td>
                                                <strong>
                                                    {bill.billNumber || "N/A"}
                                                </strong>
                                            </td>

                                            <td>
                                                <div className="payment-patient">
                                                    <strong>
                                                        {bill.patientName || "Unknown Patient"}
                                                    </strong>
                                                    <span>
                                                        {bill.patientId || "N/A"}
                                                    </span>
                                                </div>
                                            </td>

                                            <td>{bill.department || "N/A"}</td>

                                            <td>
                                                {formatCurrency(getAmount(bill))}
                                            </td>

                                            <td>
                                                {formatCurrency(getPaid(bill))}
                                            </td>

                                            <td>
                                                <strong>
                                                    {formatCurrency(getBalance(bill))}
                                                </strong>
                                            </td>

                                            <td>
                                                <span className={`payment-status ${statusClass}`}>
                                                    {status}
                                                </span>
                                            </td>

                                            <td>
                                                {getBalance(bill) > 0 ? (
                                                    <button
                                                        type="button"
                                                        className="payment-collect-small"
                                                        onClick={() => {
                                                            setSelectedBillId(String(bill.id));
                                                            setPaymentAmount(
                                                                String(getBalance(bill))
                                                            );
                                                            setShowForm(true);
                                                        }}
                                                    >
                                                        Collect
                                                    </button>
                                                ) : (
                                                    <span className="payment-completed">
                                                        <CheckCircle size={15} />
                                                        Completed
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan="8">
                                        <div className="payment-empty">
                                            <Receipt size={30} />
                                            <strong>
                                                {invalidDateRange
                                                    ? "Invalid date range"
                                                    : "No billing records found"}
                                            </strong>
                                            <span>
                                                {invalidDateRange
                                                    ? "Please select a valid From Date and To Date."
                                                    : "No invoices match the selected date range and filters."}
                                            </span>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Payment history */}
            <div className="payment-panel">
                <div className="payment-panel-heading">
                    <div>
                        <h2>Recent Payment Transactions</h2>
                        <p>
                            Payment history for the selected date range.
                        </p>
                    </div>
                </div>

                <div className="payment-table-wrap">
                    <table className="payment-table">
                        <thead>
                            <tr>
                                <th>Payment ID</th>
                                <th>Invoice No.</th>
                                <th>Patient</th>
                                <th>Department</th>
                                <th>Amount</th>
                                <th>Method</th>
                                <th>Reference</th>
                                <th>Date</th>
                                <th>Status</th>
                            </tr>
                        </thead>

                        <tbody>
                            {dateFilteredPayments.length > 0 ? (
                                dateFilteredPayments.map((payment, index) => (
                                    <tr key={payment.id || index}>
                                        <td>
                                            <strong>{payment.id || "N/A"}</strong>
                                        </td>

                                        <td>{payment.billNumber || "N/A"}</td>

                                        <td>
                                            {payment.patientName || "Unknown Patient"}
                                        </td>

                                        <td>{payment.department || "N/A"}</td>

                                        <td>
                                            {formatCurrency(payment.amount || 0)}
                                        </td>

                                        <td>{payment.paymentMethod || "N/A"}</td>

                                        <td>{payment.referenceNumber || "—"}</td>

                                        <td>
                                            {payment.date
                                                ? new Date(payment.date).toLocaleString("en-IN")
                                                : "N/A"}
                                        </td>

                                        <td>
                                            <span className="payment-status paid">
                                                {payment.status || "Completed"}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="9">
                                        <div className="payment-empty">
                                            <CreditCard size={30} />
                                            <strong>
                                                {invalidDateRange
                                                    ? "Invalid date range"
                                                    : "No payment transactions found"}
                                            </strong>
                                            <span>
                                                {invalidDateRange
                                                    ? "Please select a valid date range."
                                                    : "No payment transactions match the selected date range."}
                                            </span>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

        </div>
    );
}
