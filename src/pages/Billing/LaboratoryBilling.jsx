
import React from "react";
import DepartmentBilling from "../../components/DepartmentBilling";

function LaboratoryBilling() {
    return (
        <DepartmentBilling
            title="Laboratory Billing"
            description="Manage laboratory test bills, payment status, and patient billing records."
            department="Laboratory"
        />
    );
}

export default LaboratoryBilling;
