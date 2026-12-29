
import { useRef, useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import * as XLSX from "xlsx";
import api from "../../../services/api";

const HEADERS = [
    "Name",
    "Email",
    "Phone",
    "Training Type",
    "Custom Training Type",
    "Amount To Be Paid",
    "Amount Paid",
    "Membership Start Date",
    "Membership End Date",
    "Reminder Date"
];

function excelDateToISO(value) {
    if (value === null || value === undefined || value === "") {
        return "";
    }

    if (value instanceof Date && !Number.isNaN(value.getTime())) {
        return [
            value.getFullYear(),
            String(value.getMonth() + 1).padStart(2, "0"),
            String(value.getDate()).padStart(2, "0")
        ].join("-");
    }

    if (typeof value === "number") {
        const parsed = XLSX.SSF.parse_date_code(value);

        if (!parsed) return "";

        return [
            parsed.y,
            String(parsed.m).padStart(2, "0"),
            String(parsed.d).padStart(2, "0")
        ].join("-");
    }

    const text = String(value).trim();

    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
        return text;
    }

    const match = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);

    if (match) {
        const [, day, month, year] = match;

        return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    }

    return "";
}

function createErrorReport(failed) {
    if (!failed?.length) return;

    const rows = failed.map(item => ({
        "Excel Row": item.row,
        "Name": item.name,
        "Email": item.email,
        "Reason": item.reason
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(workbook, worksheet, "Failed Members");

    XLSX.writeFile(workbook, "Kaumodaki_Member_Import_Errors.xlsx");
}

export default function MemberExcelActions({ onImported }) {
    const fileInputRef = useRef(null);
    const [importing, setImporting] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [message, setMessage] = useState(null);

    const downloadTemplate = () => {
        const sample = [{
            "Name": "Rahul Sharma",
            "Email": "rahul@example.com",
            "Phone": "9876543210",
            "Training Type": "Weight Training, Cardio",
            "Custom Training Type": "",
            "Amount To Be Paid": 5000,
            "Amount Paid": 2000,
            "Membership Start Date": "2026-12-20",
            "Membership End Date": "2027-01-20",
            "Reminder Date": ""
        }];

        const worksheet = XLSX.utils.json_to_sheet(sample, {
            header: HEADERS
        });

        worksheet["!cols"] = HEADERS.map(() => ({ wch: 23 }));

        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(workbook, worksheet, "Members");

        XLSX.writeFile(workbook, "Kaumodaki_Members_Template.xlsx");
    };

    const handleImport = async (event) => {
        const file = event.target.files?.[0];

        if (!file) return;

        setMessage(null);
        setImporting(true);

        try {
            const workbook = XLSX.read(await file.arrayBuffer(), {
                type: "array",
                cellDates: true
            });

            const worksheet = workbook.Sheets[workbook.SheetNames[0]];

            if (!worksheet) {
                throw new Error("Excel sheet is empty.");
            }

            const rows = XLSX.utils.sheet_to_json(worksheet, {
                defval: "",
                raw: true
            });

            if (!rows.length) {
                throw new Error("No member records found in this file.");
            }

            const members = rows
                .filter(row => Object.values(row).some(value => value !== ""))
                .map(row => {
                    const get = (name) => {
                        const key = Object.keys(row).find(
                            item => item.trim().toLowerCase() === name.toLowerCase()
                        );

                        return key ? row[key] : "";
                    };

                    return {
                        name: String(get("Name") || "").trim(),
                        email: String(get("Email") || "").trim().toLowerCase(),
                        phone: String(get("Phone") || "").trim(),

                        trainingTypes: String(get("Training Type") || "")
                            .split(",")
                            .map(item => item.trim())
                            .filter(Boolean),

                        customTrainingType: String(
                            get("Custom Training Type") || ""
                        ).trim(),

                        amountToBePaid: Number(get("Amount To Be Paid") || 0),
                        amountPaid: Number(get("Amount Paid") || 0),

                        membershipStartDate: excelDateToISO(
                            get("Membership Start Date")
                        ),

                        membershipEndDate: excelDateToISO(
                            get("Membership End Date")
                        ),

                        reminderDate: excelDateToISO(
                            get("Reminder Date")
                        )
                    };
                });

            const { data } = await api.post("/members/import", {
                members
            });

            const summary = data.summary || {};

            if (summary.failed > 0) {
                createErrorReport(data.failed);
            }

            setMessage({
                type: summary.failed > 0 ? "warning" : "success",
                text: `${summary.imported || 0} members imported successfully. ${summary.failed || 0} records failed.`
            });

            await onImported?.();

        } catch (error) {
            setMessage({
                type: "error",
                text:
                    error.response?.data?.message ||
                    error.message ||
                    "Unable to import Excel file."
            });
        } finally {
            setImporting(false);

            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const exportMembers = async () => {
        setExporting(true);
        setMessage(null);

        try {
            // Fetch all members without the current search filter.
            const { data } = await api.get("/members");

            const members = data.members || [];

            if (!members.length) {
                setMessage({
                    type: "error",
                    text: "There are no members available to export."
                });
                return;
            }

            const rows = members.map(member => ({
                "Name": member.name || "",
                "Email": member.email || "",
                "Phone": member.phone || "",

                "Training Type": (member.trainingTypes || [])
                    .map(type =>
                        type === "Others"
                            ? member.customTrainingType || "Others"
                            : type
                    )
                    .join(", "),

                "Amount To Be Paid": Number(member.amountToBePaid || 0),
                "Amount Paid": Number(member.amountPaid || 0),
                "Pending Amount": Number(member.pendingAmount || 0),

                "Membership Start Date": excelDateToISO(
                    member.membershipStartDate
                ),

                "Membership End Date": excelDateToISO(
                    member.membershipEndDate
                ),

                "Membership Status": member.membershipStatus || "",

                "Reminder Date": excelDateToISO(member.reminderDate)
            }));

            const worksheet = XLSX.utils.json_to_sheet(rows);

            worksheet["!cols"] = Object.keys(rows[0]).map(() => ({
                wch: 24
            }));

            const workbook = XLSX.utils.book_new();

            XLSX.utils.book_append_sheet(workbook, worksheet, "All Members");

            XLSX.writeFile(
                workbook,
                "Kaumodaki_Lifts_Members.xlsx"
            );

            setMessage({
                type: "success",
                text: `${members.length} members exported successfully.`
            });

        } catch (error) {
            setMessage({
                type: "error",
                text:
                    error.response?.data?.message ||
                    "Unable to export members."
            });
        } finally {
            setExporting(false);
        }
    };

    return (
        <div className="member-excel-actions">
            <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                hidden
                onChange={handleImport}
            />

            <button
                type="button"
                className="member-excel-btn template-btn"
                onClick={downloadTemplate}
            >
                <Download size={16} />
                Template
            </button>

            <button
                type="button"
                className="member-excel-btn import-btn"
                disabled={importing}
                onClick={() => fileInputRef.current?.click()}
            >
                <Upload size={16} />
                {importing ? "Importing..." : "Import Excel"}
            </button>

            <button
                type="button"
                className="member-excel-btn export-btn"
                disabled={exporting}
                onClick={exportMembers}
            >
                <FileSpreadsheet size={16} />
                {exporting ? "Exporting..." : "Export Excel"}
            </button>

            {message && (
                <div className={`member-excel-message ${message.type}`}>
                    <span>{message.text}</span>
                    <button
                        type="button"
                        onClick={() => setMessage(null)}
                    >
                        ×
                    </button>
                </div>
            )}
        </div>
    );
}
