
/* =========================================================
   COSMOS - CERTIFICATE GENERATION
   STEP 06
   Supabase Student Data Integration
   Supports ALL registered departments
   Minimum passing score: 60%
   ========================================================= */

document.addEventListener("DOMContentLoaded", initializeCertificate);


/* =========================================================
   MAIN INITIALIZATION
   ========================================================= */

async function initializeCertificate() {

    const loading = document.getElementById("certificateLoading");
    const notEligible = document.getElementById("notEligible");
    const certificateArea = document.getElementById("certificateArea");

    if (!loading || !notEligible || !certificateArea) {
        console.error("COSMOS: Certificate HTML elements missing.");
        return;
    }

    loading.style.display = "block";
    notEligible.style.display = "none";
    certificateArea.style.display = "none";

    try {

        /* CHECK STUDENT LOGIN */

        if (typeof requireCosmosStudent === "function") {

            const allowed = requireCosmosStudent();

            if (allowed === false) {
                loading.style.display = "none";
                return;
            }
        }

        const user = typeof getCurrentCosmosUser === "function"
            ? getCurrentCosmosUser()
            : null;

        if (!user || !user.username) {

            showCertificateMessage(
                "Please log in to your COSMOS student account.",
                "login.html",
                "Student Login →"
            );

            return;
        }


        /* CONNECT TO SUPABASE */

        if (typeof waitForSupabase !== "function") {
            throw new Error("Supabase configuration is missing.");
        }

        const supabase = await waitForSupabase();

        if (!supabase) {
            throw new Error("Unable to connect to Supabase.");
        }


        /* FETCH REGISTERED STUDENT */

        const student = await fetchRegisteredStudent(
            supabase,
            user
        );

        if (!student) {
            throw new Error("Registered student details not found.");
        }


        /* FETCH TEST RESULT */

        const test = getSavedTestResult();

        if (!test) {

            showCertificateMessage(
                "Please complete your department test before generating your certificate.",
                "test.html",
                "Take Department Test →"
            );

            return;
        }


        /* CHECK TEST SCORE */

        const score = getTestPercentage(test);

        if (!hasPassedTechnicalTest(test)) {

            showCertificateMessage(
                `Your score is ${score}%. You need at least 60% to receive your certificate.`,
                "test.html",
                "Retake Test →"
            );

            return;
        }


        /* FETCH CAREER RESULT */

        const careerResult = getSavedCareerResult();

        const career =
            careerResult?.career ||
            careerResult?.recommendedCareer ||
            careerResult?.title ||
            careerResult?.recommendation ||
            test?.recommendedCareer ||
            "Career Recommendation";


        /* STUDENT DETAILS FROM SUPABASE */

        const studentName =
            student.full_name ||
            student.username ||
            "Student";

        const department =
            student.department ||
            "Not specified";


        /* FETCH EXISTING CERTIFICATE */

        const existingCertificate =
            await getExistingCertificateFromDatabase(
                supabase,
                student.id
            );

        const localCertificate = getSavedCertificate();


        /* CREATE OR REUSE CERTIFICATE ID */

        const certificateId =
            existingCertificate?.certificate_id ||
            localCertificate?.certificateId ||
            createCertificateId(student);


        /* GET ISSUE DATE */

        const savedDate =
            existingCertificate?.issue_date ||
            localCertificate?.issueDate;

        const issueDate = savedDate
            ? new Date(savedDate)
            : new Date();

        const validDate = Number.isNaN(issueDate.getTime())
            ? new Date()
            : issueDate;


        /* CERTIFICATE DATA */

        const certificateData = {

            certificateId: certificateId,

            certificateNumber: certificateId,

            studentName: studentName,

            department: department,

            career: career,

            score: score,

            issueDate: validDate.toISOString(),

            status: "VALID"
        };


        /* DISPLAY CERTIFICATE DETAILS */

        setText("studentName", studentName);

        setText("certificateScore", `${score}%`);

        setText("certificateNumber", certificateId);

        setText("certificateDepartment", department);

        setText("certificateCareer", career);

        setText(
            "issueDate",
            validDate.toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "long",
                year: "numeric"
            })
        );


        /* SAVE CERTIFICATE LOCALLY */

        try {

            localStorage.setItem(
                "cosmos_certificate",
                JSON.stringify(certificateData)
            );

            localStorage.setItem(
                "cosmos_certificate_completed",
                "completed"
            );

        } catch (error) {

            console.warn("Local certificate save failed:", error);
        }


        /* COMPLETE JOURNEY */

        try {

            if (typeof completeCertificateJourney === "function") {
                completeCertificateJourney();
            }

            if (typeof completeJourneyStep === "function") {
                completeJourneyStep("certificate");
            }

        } catch (error) {

            console.warn("Journey update failed:", error);
        }


        /* PRINT BUTTON */

        const printButton = document.getElementById("printButton");

        if (printButton) {
            printButton.onclick = () => window.print();
        }


        /* DOWNLOAD BUTTON */

        const downloadButton = document.getElementById("downloadButton");

        if (downloadButton) {
            downloadButton.onclick = downloadCertificate;
        }


        /* DISPLAY CERTIFICATE */

        loading.style.display = "none";

        notEligible.style.display = "none";

        certificateArea.style.display = "block";


        /* SAVE TO SUPABASE */

        try {

            await saveCertificateToDatabase(
                supabase,
                certificateData,
                student
            );

        } catch (error) {

            console.error(
                "Certificate database save failed:",
                error.message
            );

            console.warn(
                "Certificate is displayed, but database saving needs attention."
            );
        }


        console.log("COSMOS Certificate Generated Successfully.");

        console.log("Student:", studentName);

        console.log("Department:", department);

        console.log("Score:", score);

        console.log("Certificate ID:", certificateId);

        console.log("Issue Date:", validDate);


    } catch (error) {

        console.error("COSMOS Certificate Error:", error);

        showCertificateMessage(
            error.message ||
            "Unable to generate certificate. Please try again.",
            "certificate.html",
            "Try Again ↻"
        );
    }
}


/* =========================================================
   FETCH STUDENT FROM SUPABASE
   Uses registered username
   ========================================================= */

async function fetchRegisteredStudent(supabase, user) {

    const username = user?.username?.trim();

    if (!username) {
        throw new Error("Student username is missing.");
    }

    const { data, error } = await supabase
        .from("students")
        .select("id, full_name, username, department, auth_user_id")
        .eq("username", username)
        .maybeSingle();

    if (error) {

        console.error("Student fetching error:", error.message);

        throw new Error(
            "Unable to fetch student details. Check Supabase access permissions."
        );
    }

    if (!data) {
        throw new Error(
            "No registered student found with this username."
        );
    }

    console.log("Student details fetched:", data);

    return data;
}


/* =========================================================
   FETCH EXISTING CERTIFICATE
   ========================================================= */

async function getExistingCertificateFromDatabase(
    supabase,
    studentId
) {

    if (!studentId) {
        return null;
    }

    const { data, error } = await supabase
        .from("certificates")
        .select("certificate_id, issue_date")
        .eq("user_id", studentId)
        .maybeSingle();

    if (error) {

        console.warn(
            "Existing certificate lookup failed:",
            error.message
        );

        return null;
    }

    return data || null;
}


/* =========================================================
   GET SAVED TEST RESULT
   Supports account-scoped storage
   ========================================================= */

function getSavedTestResult() {

    if (typeof getCosmosSession === "function") {

        const result = safeCall(
            () => getCosmosSession("cosmos_test"),
            null
        );

        if (result && typeof result === "object") {
            return result;
        }
    }

    const possibleKeys = [
        "cosmos_test",
        "cosmos_test_result",
        "cosmosTestResult",
        "technicalTestResult"
    ];

    for (const key of possibleKeys) {

        const result = readStoredValue(key);

        if (result && typeof result === "object") {
            return result;
        }
    }

    return null;
}


/* =========================================================
   GET TEST PERCENTAGE
   ========================================================= */

function getTestPercentage(test) {

    if (!test || typeof test !== "object") {
        return 0;
    }

    const percentageFields = [
        "percentage",
        "scorePercentage",
        "percent",
        "resultPercentage",
        "finalPercentage",
        "percentageScore"
    ];

    for (const field of percentageFields) {

        const value = test[field];

        if (value !== undefined && value !== null && value !== "") {

            const percentage = Number(value);

            if (Number.isFinite(percentage)) {

                return Math.max(
                    0,
                    Math.min(100, percentage)
                );
            }
        }
    }


    /* CALCULATE FROM OBTAINED MARKS */

    const score = Number(
        test.score ??
        test.marksObtained ??
        test.correctAnswers ??
        test.correctCount
    );

    const total = Number(
        test.totalQuestions ??
        test.total ??
        test.maxScore ??
        test.totalMarks ??
        test.questionCount
    );

    if (
        Number.isFinite(score) &&
        Number.isFinite(total) &&
        total > 0
    ) {

        return Math.max(
            0,
            Math.min(
                100,
                Math.round((score / total) * 100)
            )
        );
    }


    /* DIRECT SCORE */

    if (
        test.score !== undefined &&
        test.score !== null &&
        test.score !== ""
    ) {

        const numericScore = Number(test.score);

        if (
            Number.isFinite(numericScore) &&
            numericScore >= 0 &&
            numericScore <= 100
        ) {
            return numericScore;
        }
    }

    return 0;
}


/* =========================================================
   TEST PASS VALIDATION
   MINIMUM 60%
   ========================================================= */

function hasPassedTechnicalTest(test) {

    if (!test || typeof test !== "object") {
        return false;
    }

    if (
        test.passed === false ||
        test.passed === "false"
    ) {
        return false;
    }

    return getTestPercentage(test) >= 60;
}


/* =========================================================
   GET CAREER RESULT
   ========================================================= */

function getSavedCareerResult() {

    if (typeof getCosmosSession === "function") {

        const result = safeCall(
            () => getCosmosSession("cosmos_career"),
            null
        );

        if (result && typeof result === "object") {
            return result;
        }
    }

    const result = readStoredValue("cosmos_career");

    return result && typeof result === "object"
        ? result
        : null;
}


/* =========================================================
   GET SAVED CERTIFICATE
   ========================================================= */

function getSavedCertificate() {

    const result = readStoredValue("cosmos_certificate");

    return result && typeof result === "object"
        ? result
        : null;
}


/* =========================================================
   READ LOCAL OR SESSION STORAGE
   ========================================================= */

function readStoredValue(key) {

    for (const storage of [
        localStorage,
        sessionStorage
    ]) {

        try {

            const raw = storage.getItem(key);

            if (raw === null) {
                continue;
            }

            try {
                return JSON.parse(raw);
            } catch {
                return raw;
            }

        } catch (error) {

            console.warn("Storage read failed:", error);
        }
    }

    return null;
}


/* =========================================================
   SAFE FUNCTION CALL
   ========================================================= */

function safeCall(callback, fallback) {

    try {
        return callback();
    } catch (error) {

        console.warn("COSMOS helper error:", error);

        return fallback;
    }
}


/* =========================================================
   CREATE UNIQUE CERTIFICATE ID
   ========================================================= */

function createCertificateId(student) {

    const studentId =
        student?.id ||
        student?.username ||
        "STUDENT";

    const namePart = String(studentId)
        .replace(/[^A-Za-z0-9]/g, "")
        .substring(0, 6)
        .toUpperCase() || "STUD";

    const randomPart = Math.random()
        .toString(36)
        .substring(2, 8)
        .toUpperCase();

    return `COSMOS-${namePart}-${randomPart}`;
}


/* =========================================================
   DISPLAY TEXT SAFELY
   ========================================================= */

function setText(id, value) {

    const element = document.getElementById(id);

    if (element) {

        element.textContent = String(value ?? "");

    } else {

        console.warn(
            `COSMOS: HTML element #${id} not found.`
        );
    }
}


/* =========================================================
   SHOW CERTIFICATE MESSAGE
   ========================================================= */

function showCertificateMessage(
    messageText,
    url,
    buttonText
) {

    const loading = document.getElementById("certificateLoading");

    const notEligible = document.getElementById("notEligible");

    const message = document.getElementById("notEligibleMessage");

    const certificateArea = document.getElementById("certificateArea");


    if (loading) {
        loading.style.display = "none";
    }

    if (certificateArea) {
        certificateArea.style.display = "none";
    }

    if (notEligible) {
        notEligible.style.display = "block";
    }

    if (message) {
        message.textContent = messageText;
    }

    const link = notEligible?.querySelector("a");

    if (link) {

        link.href = url;

        link.textContent = buttonText;

        if (url === "certificate.html") {

            link.onclick = event => {
                event.preventDefault();
                window.location.reload();
            };
        }
    }

    console.info("COSMOS Certificate:", messageText);
}


/* =========================================================
   SAVE CERTIFICATE TO SUPABASE
   ========================================================= */

async function saveCertificateToDatabase(
    supabase,
    certificate,
    student
) {

    if (!student?.id) {
        throw new Error("Student database ID is missing.");
    }

    const { error } = await supabase
        .from("certificates")
        .upsert(
            {
                certificate_id: certificate.certificateId,

                user_id: student.id,

                student_name: certificate.studentName,

                department: certificate.department,

                career: certificate.career,

                score: certificate.score,

                issue_date: certificate.issueDate,

                status: certificate.status
            },
            {
                onConflict: "certificate_id"
            }
        );

    if (error) {

        console.error(
            "Supabase certificate saving error:",
            error.message
        );

        throw error;
    }

    console.log("Certificate saved successfully in Supabase.");
}


/* =========================================================
   DOWNLOAD CERTIFICATE AS PDF
   ========================================================= */

async function downloadCertificate() {

    const certificateCard =
        document.querySelector(".certificate-card");

    const downloadButton =
        document.getElementById("downloadButton");

    if (!certificateCard) {

        alert("Certificate not found.");

        return;
    }

    if (typeof html2pdf !== "function") {

        alert(
            "PDF tool did not load. Please refresh the page."
        );

        return;
    }


    const studentName =
        document.getElementById("studentName")
            ?.textContent.trim() || "Student";

    const certificateId =
        document.getElementById("certificateNumber")
            ?.textContent.trim() || "Certificate";


    const safeName = `${studentName}-${certificateId}`
        .replace(/[^A-Za-z0-9_-]+/g, "-");

    const filename =
        `COSMOS-Certificate-${safeName}.pdf`;


    const originalText =
        downloadButton?.textContent ||
        "Download / Save PDF";


    if (downloadButton) {

        downloadButton.disabled = true;

        downloadButton.textContent = "Preparing PDF...";
    }


    try {

        const options = {

            margin: 6,

            image: {
                type: "jpeg",
                quality: 0.98
            },

            html2canvas: {
                scale: 2,
                useCORS: true,
                allowTaint: false,
                backgroundColor: "#ffffff"
            },

            jsPDF: {
                unit: "mm",
                format: "a4",
                orientation: "landscape"
            },

            pagebreak: {
                mode: [
                    "avoid-all",
                    "css",
                    "legacy"
                ]
            }
        };


        const pdfBlob = await html2pdf()
            .set(options)
            .from(certificateCard)
            .outputPdf("blob");


        if (
            !(pdfBlob instanceof Blob) ||
            pdfBlob.size === 0
        ) {
            throw new Error("The PDF file is empty.");
        }


        const downloadUrl =
            URL.createObjectURL(pdfBlob);

        const link = document.createElement("a");

        link.href = downloadUrl;

        link.download = filename;

        link.style.display = "none";

        document.body.appendChild(link);

        link.click();

        link.remove();


        window.setTimeout(() => {

            URL.revokeObjectURL(downloadUrl);

        }, 2000);


    } catch (error) {

        console.error(
            "Certificate PDF download failed:",
            error
        );

        alert(
            "The PDF could not be created. Please try again."
        );

    } finally {

        if (downloadButton) {

            downloadButton.disabled = false;

            downloadButton.textContent = originalText;
        }
    }
}
