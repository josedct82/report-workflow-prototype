import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";

import "./CreateReport.css";

type DataType =
  | ""
  | "Varchar(100)"
  | "Varchar(500)"
  | "Varchar(2000)"
  | "Integer"
  | "Decimal"
  | "Date"
  | "Datetime"
  | "Boolean";

interface ColumnConfiguration {
  sourceColumn: string;
  columnName: string;
  dataType: DataType;
  mainScreen: boolean;
  detailScreen: boolean;
}

interface CsvData {
  headers: string[];
  rows: string[][];
}

interface ReportPayload {
  reportName: string;
  groupCategory: string;
  fileName: string;
  columns: ColumnConfiguration[];
  previewRows: string[][];
}

const DATA_TYPES: DataType[] = [
  "Varchar(100)",
  "Varchar(500)",
  "Varchar(2000)",
  "Integer",
  "Decimal",
  "Date",
  "Datetime",
  "Boolean",
];

const GROUP_CATEGORIES = [
  "Reports",
  "Human Resources",
  "Finance",
  "Operations",
];

const CreateReport = () => {
  const [currentStep, setCurrentStep] = useState(1);

  const [reportName, setReportName] = useState("");
  const [groupCategory, setGroupCategory] = useState("Reports");

  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [csvData, setCsvData] = useState<CsvData>({
    headers: [],
    rows: [],
  });

  const [columns, setColumns] = useState<ColumnConfiguration[]>([]);

  const [isDragging, setIsDragging] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const previewRows = useMemo(
    () => csvData.rows.slice(0, 10),
    [csvData.rows]
  );

  const allDataTypesSelected = columns.every(
    (column) => column.dataType !== ""
  );

  const step1Valid =
    reportName.trim() !== "" &&
    groupCategory.trim() !== "" &&
    selectedFile !== null;

  const step2Valid =
    columns.length > 0 &&
    allDataTypesSelected &&
    columns.every((column) => column.columnName.trim() !== "");

  /*
   * Basic CSV parser supporting:
   * value1,value2
   * "value with, comma",value2
   * "quoted ""text""",value2
   */
  const parseCsvLine = (line: string): string[] => {
    const values: string[] = [];

    let currentValue = "";
    let insideQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];

      if (char === '"') {
        const nextChar = line[i + 1];

        if (insideQuotes && nextChar === '"') {
          currentValue += '"';
          i++;
        } else {
          insideQuotes = !insideQuotes;
        }
      } else if (char === "," && !insideQuotes) {
        values.push(currentValue.trim());
        currentValue = "";
      } else {
        currentValue += char;
      }
    }

    values.push(currentValue.trim());

    return values;
  };

  const parseCsv = (content: string): CsvData => {
    const normalizedContent = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

    const lines = normalizedContent
      .split("\n")
      .filter((line) => line.trim() !== "");

    if (lines.length === 0) {
      throw new Error("The selected CSV file is empty.");
    }

    const headers = parseCsvLine(lines[0]).map((header) =>
      header.replace(/^\uFEFF/, "").trim()
    );

    const rows = lines.slice(1).map(parseCsvLine);

    return {
      headers,
      rows,
    };
  };

  const processFile = (file: File) => {
    if (!file.name.toLowerCase().endsWith(".csv")) {
      alert("Please select a CSV file.");
      return;
    }

    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const result = event.target?.result;

        if (typeof result !== "string") {
          throw new Error("The file could not be read.");
        }

        const parsedData = parseCsv(result);

        if (parsedData.headers.length === 0) {
          throw new Error("No columns were found in the file.");
        }

        setSelectedFile(file);
        setCsvData(parsedData);

        setColumns(
          parsedData.headers.map((header) => ({
            sourceColumn: header,
            columnName: header,
            dataType: "",
            mainScreen: true,
            detailScreen: true,
          }))
        );

        setSuccessMessage("");
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "An error occurred while reading the file.";

        alert(message);
      }
    };

    reader.onerror = () => {
      alert("The selected file could not be read.");
    };

    reader.readAsText(file, "UTF-8");
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (file) {
      processFile(file);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();

    setIsDragging(false);

    const file = event.dataTransfer.files?.[0];

    if (file) {
      processFile(file);
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const updateColumn = (
    index: number,
    field: keyof ColumnConfiguration,
    value: string | boolean
  ) => {
    setColumns((previousColumns) =>
      previousColumns.map((column, columnIndex) =>
        columnIndex === index
          ? {
              ...column,
              [field]: value,
            }
          : column
      )
    );
  };

  const goToStep2 = () => {
    if (!step1Valid) {
      alert("Please complete the report information and upload a CSV file.");
      return;
    }

    setCurrentStep(2);
  };

  const goToStep3 = () => {
    if (!step2Valid) {
      alert("Please select a data type for every column.");
      return;
    }

    setCurrentStep(3);
  };

  const goToStep4 = () => {
    setCurrentStep(4);
  };

  const createReport = async () => {
    if (!selectedFile) {
      return;
    }

    const payload: ReportPayload = {
      reportName,
      groupCategory,
      fileName: selectedFile.name,
      columns,
      previewRows,
    };

    try {
      setIsCreating(true);
      setSuccessMessage("");

      /*
       * Replace this section later with the Python API call.
       *
       * Example:
       *
       * const response = await fetch("/api/reports", {
       *   method: "POST",
       *   headers: {
       *     "Content-Type": "application/json",
       *   },
       *   body: JSON.stringify(payload),
       * });
       *
       * if (!response.ok) {
       *   throw new Error("Report creation failed.");
       * }
       */

      console.log("Report payload:", payload);

      await new Promise((resolve) => setTimeout(resolve, 1000));

      setSuccessMessage(
        `Report "${reportName}" was created successfully.`
      );
    } catch {
      alert("An error occurred while creating the report.");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="create-report-page">
      <header className="page-header">
        <span className="close-icon">×</span>

        <span className="company-name">
          Company Name
        </span>

        <span className="separator">|</span>

        <span className="page-title">
          Create Report
        </span>
      </header>

      <main className="content-container">
        <StepIndicator currentStep={currentStep} />

        {currentStep === 1 && (
          <section className="report-card">
            <div className="section-header">
              <h2>Step 1. Upload File</h2>

              <p>
                Enter the report information and upload the CSV file
                containing the report data.
              </p>
            </div>

            <div className="form-field">
              <label htmlFor="reportName">
                <span className="required">*</span>
                Report Name
              </label>

              <input
                id="reportName"
                type="text"
                value={reportName}
                onChange={(event) =>
                  setReportName(event.target.value)
                }
              />
            </div>

            <div className="form-field">
              <label htmlFor="groupCategory">
                <span className="required">*</span>
                Group Category
              </label>

              <select
                id="groupCategory"
                value={groupCategory}
                onChange={(event) =>
                  setGroupCategory(event.target.value)
                }
              >
                {GROUP_CATEGORIES.map((category) => (
                  <option
                    key={category}
                    value={category}
                  >
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <p className="category-note">
              Note: If you don't find the required group category,
              please create a <a href="#">new group here</a>.
            </p>

            <div
              className={`upload-zone ${
                isDragging ? "upload-zone-dragging" : ""
              }`}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
            >
              <div className="upload-icon">
                ⇧
              </div>

              <strong>
                Drag and drop your CSV file here
              </strong>

              <span>or</span>

              <button
                type="button"
                className="primary-button"
                onClick={() =>
                  fileInputRef.current?.click()
                }
              >
                Select CSV File
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                hidden
                onChange={handleFileChange}
              />
            </div>

            {selectedFile && (
              <div className="selected-file">
                <div>
                  <span className="file-icon">
                    ▣
                  </span>

                  <strong>
                    {selectedFile.name}
                  </strong>

                  <span className="file-size">
                    {(
                      selectedFile.size / 1024
                    ).toFixed(1)}{" "}
                    KB
                  </span>
                </div>

                <span className="file-success">
                  ✓
                </span>
              </div>
            )}

            <div className="card-footer end">
              <button
                type="button"
                className="primary-button"
                onClick={goToStep2}
                disabled={!step1Valid}
              >
                Continue
              </button>
            </div>
          </section>
        )}

        {currentStep === 2 && (
          <section className="report-card">
            <div className="section-header">
              <h2>
                Step 2. Configure Columns
              </h2>

              <p>
                Review the columns from your file,
                manually select the data type and
                define where each column will be displayed.
              </p>
            </div>

            <div className="information-message">
              <span className="info-icon">
                i
              </span>

              <div>
                <strong>
                  Data types are not detected automatically.
                </strong>

                <p>
                  Please select the appropriate data
                  type for each column before continuing.
                </p>
              </div>
            </div>

            <div className="table-container">
              <table className="configuration-table">
                <thead>
                  <tr>
                    <th>Source Column</th>

                    <th>
                      Column Name
                      <span className="header-info">
                        ⓘ
                      </span>
                    </th>

                    <th>
                      Data Type
                      <span className="header-info">
                        ⓘ
                      </span>
                    </th>

                    <th>
                      Main Screen (Grid)
                      <span className="header-info">
                        ⓘ
                      </span>
                    </th>

                    <th>
                      Detail Screen
                      <span className="header-info">
                        ⓘ
                      </span>
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {columns.map(
                    (column, index) => (
                      <tr key={column.sourceColumn}>
                        <td className="source-column">
                          {column.sourceColumn}
                        </td>

                        <td>
                          <input
                            type="text"
                            value={
                              column.columnName
                            }
                            onChange={(event) =>
                              updateColumn(
                                index,
                                "columnName",
                                event.target.value
                              )
                            }
                          />
                        </td>

                        <td>
                          <select
                            value={
                              column.dataType
                            }
                            onChange={(event) =>
                              updateColumn(
                                index,
                                "dataType",
                                event.target
                                  .value as DataType
                              )
                            }
                            className={
                              column.dataType === ""
                                ? "placeholder-select"
                                : ""
                            }
                          >
                            <option
                              value=""
                              disabled
                            >
                              Select data type
                            </option>

                            {DATA_TYPES.map(
                              (dataType) => (
                                <option
                                  key={dataType}
                                  value={dataType}
                                >
                                  {dataType}
                                </option>
                              )
                            )}
                          </select>
                        </td>

                        <td>
                          <select
                            value={
                              column.mainScreen
                                ? "Yes"
                                : "No"
                            }
                            onChange={(event) =>
                              updateColumn(
                                index,
                                "mainScreen",
                                event.target.value ===
                                  "Yes"
                              )
                            }
                          >
                            <option value="Yes">
                              Yes
                            </option>

                            <option value="No">
                              No
                            </option>
                          </select>
                        </td>

                        <td>
                          <select
                            value={
                              column.detailScreen
                                ? "Yes"
                                : "No"
                            }
                            onChange={(event) =>
                              updateColumn(
                                index,
                                "detailScreen",
                                event.target.value ===
                                  "Yes"
                              )
                            }
                          >
                            <option value="Yes">
                              Yes
                            </option>

                            <option value="No">
                              No
                            </option>
                          </select>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>

            <div className="card-footer">
              <button
                type="button"
                className="secondary-button"
                onClick={() =>
                  setCurrentStep(1)
                }
              >
                Back
              </button>

              <button
                type="button"
                className="primary-button"
                onClick={goToStep3}
                disabled={!step2Valid}
              >
                Continue
              </button>
            </div>
          </section>
        )}

        {currentStep === 3 && (
          <section className="report-card">
            <div className="section-header">
              <h2>
                Step 3. Preview Data
              </h2>

              <p>
                Below is a preview of the first 10
                records from the uploaded file.
              </p>
            </div>

            <div className="information-message">
              <span className="info-icon">
                i
              </span>

              <div>
                <strong>
                  Review the source data before importing.
                </strong>

                <p>
                  Confirm that the values are compatible
                  with the data types selected in the
                  previous step.
                </p>
              </div>
            </div>

            <div className="table-container">
              <table className="preview-table">
                <thead>
                  <tr>
                    {csvData.headers.map(
                      (header) => (
                        <th key={header}>
                          {header}
                        </th>
                      )
                    )}
                  </tr>
                </thead>

                <tbody>
                  {previewRows.map(
                    (row, rowIndex) => (
                      <tr key={rowIndex}>
                        {csvData.headers.map(
                          (_, columnIndex) => (
                            <td
                              key={
                                columnIndex
                              }
                            >
                              {row[
                                columnIndex
                              ] ?? ""}
                            </td>
                          )
                        )}
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>

            <div className="preview-count">
              Showing{" "}
              <strong>
                {previewRows.length}
              </strong>{" "}
              of{" "}
              <strong>
                {csvData.rows.length}
              </strong>{" "}
              records.
            </div>

            <div className="card-footer">
              <button
                type="button"
                className="secondary-button"
                onClick={() =>
                  setCurrentStep(2)
                }
              >
                Back
              </button>

              <button
                type="button"
                className="primary-button"
                onClick={goToStep4}
              >
                Continue
              </button>
            </div>
          </section>
        )}

        {currentStep === 4 && (
          <section className="report-card">
            <div className="section-header">
              <h2>
                Step 4. Create Report
              </h2>

              <p>
                Review the report configuration before
                starting the creation and import process.
              </p>
            </div>

            <div className="summary-box">
              <div className="summary-title">
                <span className="info-icon">
                  i
                </span>

                <strong>
                  Summary
                </strong>
              </div>

              <div className="summary-values">
                <span>
                  <strong>Report Name:</strong>{" "}
                  {reportName}
                </span>

                <span className="summary-separator">
                  |
                </span>

                <span>
                  <strong>
                    Group Category:
                  </strong>{" "}
                  {groupCategory}
                </span>

                <span className="summary-separator">
                  |
                </span>

                <span>
                  <strong>File:</strong>{" "}
                  {selectedFile?.name}
                </span>

                <span className="summary-separator">
                  |
                </span>

                <span>
                  <strong>Records:</strong>{" "}
                  {csvData.rows.length}
                </span>
              </div>
            </div>

            <div className="configuration-summary">
              <h3>
                Column Configuration
              </h3>

              <table className="preview-table">
                <thead>
                  <tr>
                    <th>Column</th>
                    <th>Data Type</th>
                    <th>Main Screen</th>
                    <th>Detail Screen</th>
                  </tr>
                </thead>

                <tbody>
                  {columns.map((column) => (
                    <tr
                      key={column.sourceColumn}
                    >
                      <td>
                        {column.columnName}
                      </td>

                      <td>
                        {column.dataType}
                      </td>

                      <td>
                        {column.mainScreen
                          ? "Yes"
                          : "No"}
                      </td>

                      <td>
                        {column.detailScreen
                          ? "Yes"
                          : "No"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {successMessage && (
              <div className="success-message">
                ✓ {successMessage}
              </div>
            )}

            <div className="card-footer">
              <button
                type="button"
                className="secondary-button"
                onClick={() =>
                  setCurrentStep(3)
                }
                disabled={isCreating}
              >
                Back
              </button>

              <button
                type="button"
                className="create-button"
                onClick={createReport}
                disabled={isCreating}
              >
                {isCreating
                  ? "Creating..."
                  : "⊕ Create Report"}
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

interface StepIndicatorProps {
  currentStep: number;
}

const StepIndicator = ({
  currentStep,
}: StepIndicatorProps) => {
  const steps = [
    {
      number: 1,
      title: "Upload File",
      description: "Select the CSV file",
    },
    {
      number: 2,
      title: "Configure Columns",
      description:
        "Define data types and visibility",
    },
    {
      number: 3,
      title: "Preview Data",
      description: "Review top 10 records",
    },
    {
      number: 4,
      title: "Create Report",
      description: "Confirm and create",
    },
  ];

  return (
    <div className="stepper">
      {steps.map((step, index) => {
        const completed =
          step.number < currentStep;

        const active =
          step.number === currentStep;

        return (
          <div
            className="step-wrapper"
            key={step.number}
          >
            <div className="step">
              <div
                className={[
                  "step-circle",
                  active ? "active" : "",
                  completed
                    ? "completed"
                    : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {completed
                  ? "✓"
                  : step.number}
              </div>

              <div className="step-text">
                <strong>
                  {step.title}
                </strong>

                <span>
                  {step.description}
                </span>
              </div>
            </div>

            {index <
              steps.length - 1 && (
              <div
                className={`step-line ${
                  completed
                    ? "completed-line"
                    : ""
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};

export default CreateReport;