
import { useRef, useState } from "react";
import {
    Download,
    FileSpreadsheet,
    Upload,
    X,
    CheckCircle2,
    AlertCircle
} from "lucide-react";
import * as XLSX from "xlsx";
import api from "../../../services/api";
import "../../../styles/MemberExcelActions.css"

const FIELDS = [
    { key: "name", label: "Member Name", required: true },
    { key: "email", label: "Email" },
    { key: "phone", label: "Phone" },
    { key: "trainingTypes", label: "Training Type" },
    { key: "customTrainingType", label: "Custom Training Type" },
    { key: "amountToBePaid", label: "Amount To Be Paid" },
    { key: "amountPaid", label: "Amount Paid" },
    { key: "membershipStartDate", label: "Membership Start Date" },
    { key: "membershipEndDate", label: "Membership End Date" },
    { key: "reminderDate", label: "Reminder Date" }
];

const ALIASES = {
    name: [
        "name", "member name", "full name", "customer name",
        "client name", "student name", "person name"
    ],
    email: [
        "email", "email id", "email address", "mail", "e mail"
    ],
    phone: [
        "phone", "mobile", "mobile number", "contact",
        "contact number", "phone number", "telephone", "whatsapp"
    ],
    trainingTypes: [
        "training type", "training", "workout", "workout type",
        "service", "plan", "membership type"
    ],
    customTrainingType: [
        "custom training type", "other training", "custom training"
    ],
    amountToBePaid: [
        "amount to be paid", "total amount", "total fees",
        "fees", "membership fees", "package amount", "amount",
        "total", "bill amount"
    ],
    amountPaid: [
        "amount paid", "paid", "paid amount", "received",
        "received amount", "payment received", "deposit"
    ],
    membershipStartDate: [
        "membership start date", "start date", "joining date",
        "join date", "date of joining", "registration date",
        "admission date", "from date"
    ],
    membershipEndDate: [
        "membership end date", "end date", "expiry date",
        "expiration date", "valid till", "valid until",
        "membership expiry", "to date"
    ],
    reminderDate: [
        "reminder date", "payment reminder", "follow up date",
        "followup date", "next follow up", "due reminder"
    ]
};

const normalizeHeader = value =>
    String(value ?? "")
        .toLowerCase()
        .trim()
        .replace(/[_-]/g, " ")
        .replace(/[^a-z0-9 ]/g, "")
        .replace(/\s+/g, " ");

function getAliasMatch(header) {
    const normalized = normalizeHeader(header);

    return FIELDS.find(field =>
        ALIASES[field.key]?.some(alias =>
            normalizeHeader(alias) === normalized
        )
    )?.key || "";
}


function parseDate(value) {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return "";
    }

    // Validate and return ISO date: YYYY-MM-DD
    const makeISODate = (year, month, day) => {
        const y = Number(year);
        const m = Number(month);
        const d = Number(day);

        if (
            !Number.isInteger(y) ||
            !Number.isInteger(m) ||
            !Number.isInteger(d) ||
            y < 1900 ||
            y > 2200 ||
            m < 1 ||
            m > 12 ||
            d < 1 ||
            d > 31
        ) {
            return "";
        }

        const date = new Date(Date.UTC(y, m - 1, d));

        if (
            date.getUTCFullYear() !== y ||
            date.getUTCMonth() !== m - 1 ||
            date.getUTCDate() !== d
        ) {
            return "";
        }

        return [
            String(y).padStart(4, "0"),
            String(m).padStart(2, "0"),
            String(d).padStart(2, "0")
        ].join("-");
    };

    // Excel / JavaScript Date object
    if (value instanceof Date) {
        if (Number.isNaN(value.getTime())) return "";

        return makeISODate(
            value.getUTCFullYear(),
            value.getUTCMonth() + 1,
            value.getUTCDate()
        );
    }

    // Excel serial date number
    if (typeof value === "number") {
        const parsed = XLSX.SSF.parse_date_code(value);

        if (!parsed) return "";

        return makeISODate(
            parsed.y,
            parsed.m,
            parsed.d
        );
    }

    const text = String(value).trim();

    if (!text) return "";

    // ISO: YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss
    let match = text.match(
        /^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|T|\s)/
    );

    if (match) {
        return makeISODate(
            match[1],
            match[2],
            match[3]
        );
    }

    // Year first: YYYY/MM/DD or YYYY.MM.DD
    match = text.match(
        /^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/
    );

    if (match) {
        return makeISODate(
            match[1],
            match[2],
            match[3]
        );
    }

    // Indian format: DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY
    // Ambiguous dates are interpreted as DD/MM/YYYY.
    match = text.match(
        /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/
    );

    if (match) {
        return makeISODate(
            match[3],
            match[2],
            match[1]
        );
    }

    // Month names: 20 Dec 2026, 20 December 2026
    match = text.match(
        /^(\d{1,2})[\s-]+([a-zA-Z]+)[\s,-]+(\d{4})$/
    );

    if (match) {
        const months = {
            jan: 1, january: 1,
            feb: 2, february: 2,
            mar: 3, march: 3,
            apr: 4, april: 4,
            may: 5,
            jun: 6, june: 6,
            jul: 7, july: 7,
            aug: 8, august: 8,
            sep: 9, sept: 9, september: 9,
            oct: 10, october: 10,
            nov: 11, november: 11,
            dec: 12, december: 12
        };

        const month = months[match[2].toLowerCase()];

        if (!month) return "";

        return makeISODate(
            match[3],
            month,
            match[1]
        );
    }

    // Month first: Dec 20, 2026 / December 20, 2026
    match = text.match(
        /^([a-zA-Z]+)[\s-]+(\d{1,2}),?[\s-]+(\d{4})$/
    );

    if (match) {
        const months = {
            jan: 1, january: 1,
            feb: 2, february: 2,
            mar: 3, march: 3,
            apr: 4, april: 4,
            may: 5,
            jun: 6, june: 6,
            jul: 7, july: 7,
            aug: 8, august: 8,
            sep: 9, sept: 9, september: 9,
            oct: 10, october: 10,
            nov: 11, november: 11,
            dec: 12, december: 12
        };

        const month = months[match[1].toLowerCase()];

        if (!month) return "";

        return makeISODate(
            match[3],
            month,
            match[2]
        );
    }

    return "";
}


function dateToExcel(value) {
    const iso = parseDate(value);

    if (!iso) return "";

    const [year, month, day] = iso.split("-").map(Number);

    // UTC date prevents timezone shifting in Excel
    return new Date(Date.UTC(year, month - 1, day));
}

function calculateTenure(start, end) {
    const startDate = parseDate(start);
    const endDate = parseDate(end);

    if (!startDate || !endDate) return null;

    const [sy, sm, sd] = startDate.split("-").map(Number);
    const [ey, em, ed] = endDate.split("-").map(Number);

    let months = (ey - sy) * 12 + (em - sm);

    if (ed < sd) months -= 1;

    return months;
}

function createErrorReport(failed) {
    if (!failed?.length) return;

    const rows = failed.map(item => ({
        "Excel Row": item.row || "",
        "Name": item.name || "",
        "Email": item.email || "",
        "Reason": item.reason || "Import failed"
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        "Failed Members"
    );

    XLSX.writeFile(
        workbook,
        "Kaumodaki_Member_Import_Errors.xlsx"
    );
}

function createTemplate() {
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

    const worksheet = XLSX.utils.json_to_sheet(sample);
    worksheet["!cols"] = Object.keys(sample[0]).map(() => ({
        wch: 25
    }));

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(workbook, worksheet, "Members");

    XLSX.writeFile(
        workbook,
        "Kaumodaki_Members_Template.xlsx"
    );
}

function getColumnName(index) {
    let name = "";
    let number = index + 1;

    while (number > 0) {
        const remainder = (number - 1) % 26;
        name = String.fromCharCode(65 + remainder) + name;
        number = Math.floor((number - 1) / 26);
    }

    return `Column ${name}`;
}

function getInitialMapping(headers, hasHeaders) {
    const mapping = {};

    FIELDS.forEach(field => {
        mapping[field.key] = -1;
    });

    if (hasHeaders) {
        headers.forEach((header, index) => {
            const matched = getAliasMatch(header);

            if (matched && mapping[matched] === -1) {
                mapping[matched] = index;
            }
        });
    }

    return mapping;
}

function normalizeRow(row, mapping) {
    const get = key => {
        const index = mapping[key];
        return index >= 0 ? row[index] ?? "" : "";
    };

    const trainingTypes = String(get("trainingTypes") || "")
        .split(/[,;+]/)
        .map(item => item.trim())
        .filter(Boolean);

    const rawTotal = String(
        get("amountToBePaid") ?? ""
    ).trim();

    const rawPaid = String(
        get("amountPaid") ?? ""
    ).trim();

    const amountToBePaid = rawTotal
        ? Number(rawTotal.replace(/[,₹\s]/g, ""))
        : 0;

    const amountPaid = rawPaid
        ? Number(rawPaid.replace(/[,₹\s]/g, ""))
        : 0;

    const startDate = parseDate(get("membershipStartDate"));
    const endDate = parseDate(get("membershipEndDate"));

    return {
        name: String(get("name") || "").trim(),

        email: String(get("email") || "")
            .trim()
            .toLowerCase(),

        phone: String(get("phone") || "").trim(),

        trainingTypes,

        customTrainingType: String(
            get("customTrainingType") || ""
        ).trim(),

        amountToBePaid,
        amountPaid,

        membershipStartDate: startDate || "",
        membershipEndDate: endDate || "",

        membershipTenureMonths: calculateTenure(
            startDate,
            endDate
        ),

        reminderDate: parseDate(get("reminderDate")) || "",

        trainerRequired: false,
        assignedTrainer: null
    };
}

function validateRow(member) {
    if (!member.name) {
        return "Member name is missing.";
    }

    // Email is optional, but must be valid when provided.
    if (
        member.email &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(member.email)
    ) {
        return "Invalid email address.";
    }

    // Amounts default to zero, but invalid values are rejected.
    if (
        !Number.isFinite(member.amountToBePaid) ||
        !Number.isFinite(member.amountPaid) ||
        member.amountToBePaid < 0 ||
        member.amountPaid < 0
    ) {
        return "Invalid payment amount.";
    }

    if (member.amountPaid > member.amountToBePaid) {
        return "Paid amount cannot exceed total amount.";
    }

    // Validate dates only when both are supplied.
    if (
        member.membershipStartDate &&
        member.membershipEndDate &&
        (
            !member.membershipTenureMonths ||
            member.membershipTenureMonths < 1 ||
            member.membershipTenureMonths > 120
        )
    ) {
        return "Membership end date must be after start date and within 120 months.";
    }

    // Training details and custom training type are optional.
    return "";
}

export default function MemberExcelActions({ onImported }) {
    const fileInputRef = useRef(null);

    const [importing, setImporting] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [message, setMessage] = useState(null);

    const [importData, setImportData] = useState(null);
    const [mapping, setMapping] = useState({});
    const [hasHeaders, setHasHeaders] = useState(false);

    const [mappingOpen, setMappingOpen] = useState(false);

    const downloadTemplate = () => {
        createTemplate();
    };

    const handleImport = async event => {
        const file = event.target.files?.[0];

        if (!file) return;

        setMessage(null);
        setImportData(null);

        try {
            const workbook = XLSX.read(
                await file.arrayBuffer(),
                {
                    type: "array",
                    cellDates: true
                }
            );

            const worksheet = workbook.Sheets[
                workbook.SheetNames[0]
            ];

            if (!worksheet) {
                throw new Error("Excel sheet is empty.");
            }

            const rawRows = XLSX.utils.sheet_to_json(
                worksheet,
                {
                    header: 1,
                    defval: "",
                    raw: true,
                    blankrows: false
                }
            ).filter(row =>
                row.some(value =>
                    value !== null &&
                    value !== undefined &&
                    String(value).trim() !== ""
                )
            );

            if (!rawRows.length) {
                throw new Error("No records found in this file.");
            }

            const firstRow = rawRows[0];

            const detectedCount = firstRow.filter(
                value => Boolean(getAliasMatch(value))
            ).length;

            // Automatically recognize a header row when multiple
            // known field names are present.
            const detectedHeaders = detectedCount >= 2;

            const headers = detectedHeaders
                ? firstRow.map(value => String(value ?? "").trim())
                : firstRow.map((_, index) => getColumnName(index));

            const dataRows = detectedHeaders
                ? rawRows.slice(1)
                : rawRows;

            const initialMapping = getInitialMapping(
                headers,
                detectedHeaders
            );

            setImportData({
                headers,
                rows: dataRows,
                fileName: file.name
            });

            setHasHeaders(detectedHeaders);
            setMapping(initialMapping);
            setMappingOpen(true);

        } catch (error) {
            setMessage({
                type: "error",
                text: error.message || "Unable to read Excel file."
            });
        } finally {
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const updateMapping = (field, value) => {
        setMapping(previous => ({
            ...previous,
            [field]: value === "" ? -1 : Number(value)
        }));
    };

    const changeHeaderMode = enabled => {
        if (!importData) return;

        const currentRows = importData.rows;

        setHasHeaders(enabled);

        if (enabled) {
            const headerRow = currentRows[0] || [];

            setImportData(previous => ({
                ...previous,
                headers: headerRow.map(value =>
                    String(value ?? "").trim()
                ),
                rows: previous.rows.slice(1)
            }));

            setMapping(
                getInitialMapping(
                    currentRows[0].map(value => String(value ?? "")),
                    true
                )
            );
        } else {
            const columnCount = Math.max(
                ...currentRows.map(row => row.length)
            );

            setImportData(previous => ({
                ...previous,
                headers: Array.from(
                    { length: columnCount },
                    (_, index) => getColumnName(index)
                ),
                rows: currentRows
            }));

            const emptyMapping = {};

            FIELDS.forEach(field => {
                emptyMapping[field.key] = -1;
            });

            setMapping(emptyMapping);
        }
    };

    const startImport = async () => {
        if (!importData) return;

        const missingRequired = FIELDS.filter(
            field =>
                field.required &&
                mapping[field.key] === undefined ||
                field.required &&
                mapping[field.key] === -1
        );

        if (missingRequired.length) {
            setMessage({
                type: "error",
                text: `Please map these required fields: ${missingRequired.map(field => field.label).join(", ")}`
            });
            return;
        }

        const prepared = importData.rows.map((row, index) => ({
            excelRow: index + (hasHeaders ? 2 : 1),
            member: normalizeRow(row, mapping)
        }));

        const failed = [];
        const valid = [];
        const seenEmails = new Set();

        prepared.forEach(item => {
            const reason = validateRow(item.member);

            if (reason) {
                failed.push({
                    row: item.excelRow,
                    name: item.member.name,
                    email: item.member.email,
                    reason
                });
                return;
            }


            prepared.forEach(item => {
                const reason = validateRow(item.member);

                if (reason) {
                    failed.push({
                        row: item.excelRow,
                        name: item.member.name,
                        email: item.member.email,
                        reason
                    });
                    return;
                }

                // Check duplicate only if email is provided.
                if (item.member.email) {
                    if (seenEmails.has(item.member.email)) {
                        failed.push({
                            row: item.excelRow,
                            name: item.member.name,
                            email: item.member.email,
                            reason: "Duplicate email found in this Excel file."
                        });
                        return;
                    }

                    seenEmails.add(item.member.email);
                }

                valid.push(item.member);
            });

        });

        if (!valid.length) {
            if (failed.length) createErrorReport(failed);

            setMessage({
                type: "error",
                text: "No valid member records found. Please check the error report."
            });

            return;
        }

        setImporting(true);
        setMessage(null);

        try {
            const { data } = await api.post("/members/import", {
                members: valid
            });

            const summary = data.summary || {};

            const backendFailed = (data.failed || []).map(item => ({
                row: item.row,
                name: item.name,
                email: item.email,
                reason: item.reason || item.message
            }));

            const allFailed = [...failed, ...backendFailed];

            if (allFailed.length) {
                createErrorReport(allFailed);
            }

            setMessage({
                type: allFailed.length ? "warning" : "success",
                text: `${summary.imported ?? valid.length - backendFailed.length} members imported. ${allFailed.length} records failed.`
            });

            setMappingOpen(false);
            setImportData(null);

            await onImported?.();

        } catch (error) {
            setMessage({
                type: "error",
                text:
                    error.response?.data?.message ||
                    "Unable to import members. Please check the backend import API."
            });
        } finally {
            setImporting(false);
        }
    };

    const exportMembers = async () => {
        setExporting(true);
        setMessage(null);

        try {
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

                "Amount To Be Paid": Number(
                    member.amountToBePaid || 0
                ),

                "Amount Paid": Number(
                    member.amountPaid || 0
                ),

                "Pending Amount": Number(
                    member.pendingAmount ??
                    Math.max(
                        0,
                        Number(member.amountToBePaid || 0) -
                        Number(member.amountPaid || 0)
                    )
                ),

                "Membership Start Date": dateToExcel(
                    member.membershipStartDate
                ),

                "Membership End Date": dateToExcel(
                    member.membershipEndDate
                ),

                "Membership Tenure (Months)": Number(
                    member.membershipTenureMonths || 0
                ),

                "Membership Status": member.membershipStatus ||
                    (member.membershipEndDate
                        ? "Available"
                        : "Unknown"),

                "Reminder Date": dateToExcel(
                    member.reminderDate
                ),

                "Trainer Required": member.trainerRequired
                    ? "Yes"
                    : "No"
            }));

            const worksheet = XLSX.utils.json_to_sheet(rows);

            worksheet["!cols"] = Object.keys(rows[0]).map(
                header => ({
                    wch: Math.max(20, header.length + 5)
                })
            );

            // Apply Excel date formatting to all date columns.
            const dateHeaders = [
                "Membership Start Date",
                "Membership End Date",
                "Reminder Date"
            ];

            dateHeaders.forEach(header => {
                const column = Object.keys(rows[0]).indexOf(header);

                if (column < 0) return;

                for (let row = 2; row <= rows.length + 1; row++) {
                    const cellAddress = XLSX.utils.encode_cell({
                        r: row - 1,
                        c: column
                    });

                    const cell = worksheet[cellAddress];

                    if (cell && cell.v instanceof Date) {
                        cell.t = "d";
                        cell.z = "dd-mmm-yyyy";
                    }
                }
            });

            const workbook = XLSX.utils.book_new();

            XLSX.utils.book_append_sheet(
                workbook,
                worksheet,
                "All Members"
            );

            XLSX.writeFile(
                workbook,
                "Kaumodaki_Lifts_Members.xlsx",
                { cellDates: true }
            );

            setMessage({
                type: "success",
                text: `${members.length} members exported successfully with membership dates.`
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

            {mappingOpen && importData && (
                <div className="excel-mapping-overlay">
                    <div className="excel-mapping-modal">
                        <div className="excel-mapping-header">
                            <div>
                                <h2>Import Member Records</h2>
                                <p>{importData.fileName}</p>
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    setMappingOpen(false);
                                    setImportData(null);
                                }}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="excel-mapping-body">
                            <p className="excel-mapping-description">
                                Match your Excel columns with the member
                                fields below. Detected headings are mapped
                                automatically where possible.
                            </p>

                            <label className="excel-header-toggle">
                                <input
                                    type="checkbox"
                                    checked={hasHeaders}
                                    onChange={e =>
                                        changeHeaderMode(e.target.checked)
                                    }
                                />
                                First row contains column headings
                            </label>

                            <div className="excel-mapping-list">
                                {FIELDS.map(field => (
                                    <div
                                        className="excel-mapping-row"
                                        key={field.key}
                                    >
                                        <label>
                                            {field.label}
                                            {field.required && (
                                                <span> *</span>
                                            )}
                                        </label>

                                        <select
                                            value={mapping[field.key] ?? -1}
                                            onChange={e =>
                                                updateMapping(
                                                    field.key,
                                                    e.target.value
                                                )
                                            }
                                        >
                                            <option value={-1}>
                                                -- Not mapped --
                                            </option>

                                            {importData.headers.map(
                                                (header, index) => (
                                                    <option
                                                        key={index}
                                                        value={index}
                                                    >
                                                        {header || getColumnName(index)}
                                                    </option>
                                                )
                                            )}
                                        </select>
                                    </div>
                                ))}
                            </div>

                            <div className="excel-import-info">
                                <AlertCircle size={17} />
                                <span>
                                    {importData.rows.length} data rows found.
                                    Only Member Name is required. Email, phone,
                                    training, payment and all membership dates
                                    are optional. Missing details can be added later.
                                </span>
                            </div>
                        </div>

                        <div className="excel-mapping-footer">
                            <button
                                type="button"
                                className="excel-cancel-btn"
                                disabled={importing}
                                onClick={() => {
                                    setMappingOpen(false);
                                    setImportData(null);
                                }}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="excel-confirm-btn"
                                disabled={importing}
                                onClick={startImport}
                            >
                                <CheckCircle2 size={16} />
                                {importing
                                    ? "Importing..."
                                    : "Validate & Import"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
