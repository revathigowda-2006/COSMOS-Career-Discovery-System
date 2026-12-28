
/* =========================================================
   COSMOS - CERTIFICATE GENERATION
   STEP 06
   Fetches registered student details from Supabase
   Supports ALL registered departments
   Requires minimum 60% test score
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

        if (typeof requireCosmosStudent === "function") {
            const allowed = requireCosmosStudent();

            if (allowed === false) {
                loading.style.display = "none";
                return;
            }
        }

        const user = safeCall(
            () => typeof getCurrentCosmosUser === "function"
                ? getCurrentCosmosUser()
                : null,
            null
        );

        if (!user) {
            showCertificateMessage(
                "Please log in to your COSMOS student account.",
                "login.html",
                "Student Login →"
            );
            return;
        }

        /* GET SUPABASE CLIENT */

        if (typeof waitForSupabase !== "function") {
            throw new Error("Supabase initialization function is missing.");
        }

        const supabase = await waitForSupabase();

        if (!supabase) {
            throw new Error("Supabase connection unavailable.");
        }

        /* GET REGISTERED STUDENT */

        const student = await fetchRegisteredStudent(supabase, user);

        if (!student) {
            throw new Error(
                "Registered student details could not be found in Supabase."
            );
        }

        /* GET TEST RESULT */

        const test = getSavedTestResult();
        const careerResult = getSavedCareerResult();

        if (!test) {
            showCertificateMessage(
                "Please complete your department test before generating your certificate.",
                "test.html",
                "Take Department Test →"
            );
            return;
        }

        /* CHECK PASSING SCORE */

        const score = getTestPercentage(test);

        if (!hasPassedTechnicalTest(test)) {

            showCertificateMessage(
                `Your score is ${score}%. You need at least 60% to receive your certificate.`,
                "test.html",
                "Retake Test →"
            );

            return;
        }

        /* GET STUDENT DETAILS FROM SUPABASE */

        const studentName =
            student.full_name ||
            student.username ||
            "Student";

        const department =
            student.department ||
            "Not specified";

        const career =
            careerResult?.career ||
            careerResult?.recommendedCareer ||
            careerResult?.title ||
            careerResult?.recommendation ||
            test?.recommendedCareer ||
            "Career Recommendation";

        /* GET EXISTING CERTIFICATE FROM SUPABASE */

        const existingCertificate =
            await getExistingCertificateFromDatabase(
                supabase,
                user.id
            );

        const localCertificate = getSavedCertificate();

        /* GENERATE OR REUSE CERTIFICATE ID */

        const certificateId =
            existingCertificate?.certificate_id ||
            localCertificate?.certificateId ||
            createCertificateId(student);

        /* PRESERVE ORIGINAL ISSUE DATE */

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

        /* DISPLAY CERTIFICATE */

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

        /* SAVE LOCALLY */

        localStorage.setItem(
            "cosmos_certificate",
            JSON.stringify(certificateData)
        );

        localStorage.setItem(
            "cosmos_certificate_completed",
            "completed"
        );

        /* COMPLETE JOURNEY */

        safeCall(() => {

            if (typeof completeCertificateJourney === "function") {
                completeCertificateJourney();
            }

            if (typeof completeJourneyStep === "function") {
                completeJourneyStep("certificate");
            }

        }, null);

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

        /* SAVE TO SUPABASE */

        await saveCertificateToDatabase(
            supabase,
            certificateData,
            user
        );

        loading.style.display = "none";
        notEligible.style.display = "none";
        certificateArea.style.display = "block";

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
   FETCH REGISTERED STUDENT FROM SUPABASE
   ========================================================= */

async function fetchRegisteredStudent(supabase, user) {

    const possibleAuthId = user.auth_user_id || user.id;

    /* FIRST: MATCH AUTH USER ID */

    if (possibleAuthId) {

        const { data, error } = await supabase
            .from("students")
            .select("id, full_name, username, department, auth_user_id")
            .eq("auth_user_id", possibleAuthId)
            .maybeSingle();

        if (error) {
            console.warn("Auth ID student lookup:", error.message);
        }

        if (data) {
            console.log("Student fetched using auth_user_id.");
            return data;
        }
    }

    /* SECOND: MATCH STUDENT TABLE ID */

    if (user.id) {

        const { data, error } = await supabase
            .from("students")
            .select("id, full_name, username, department, auth_user_id")
            .eq("id", user.id)
            .maybeSingle();

        if (error) {
            console.warn("Student ID lookup:", error.message);
        }

        if (data) {
            console.log("Student fetched using student ID.");
            return data;
        }
    }

    /* THIRD: MATCH USERNAME */

    const username = user.username || user.name;

    if (username) {

        const { data, error } = await supabase
            .from("students")
            .select("id, full_name, username, department, auth_user_id")
            .eq("username", username)
            .maybeSingle();

        if (error) {
            console.warn("Username lookup:", error.message);
        }

        if (data) {
            console.log("Student fetched using username.");
            return data;
        }
    }

    return null;
}


/* =========================================================
   FETCH EXISTING CERTIFICATE
   ========================================================= */

async function getExistingCertificateFromDatabase(supabase, userId) {

    if (!userId) {
        return null;
    }

    const { data, error } = await supabase
        .from("certificates")
        .select("certificate_id, issue_date")
        .eq("user_id", userId)
        .maybeSingle();

    if (error) {
        console.warn("Existing certificate lookup:", error.message);
        return null;
    }

    return data || null;
}


/* =========================================================
   SAFE FUNCTION CALL
   ========================================================= */

function safeCall(callback, fallback) {
    try {
        return callback();
    } catch (error) {
        console.warn(error);
        return fallback;
    }
}


/* =========================================================
   READ LOCAL STORAGE
   ========================================================= */

function readStoredValue(key) {

    for (const storage of [localStorage, sessionStorage]) {

        try {

            const raw = storage.getItem(key);

            if (raw === null) continue;

            try {
                return JSON.parse(raw);
            } catch {
                return raw;
            }

        } catch (error) {
            console.warn(error);
        }
    }

    return null;
}


/* =========================================================
   GET SAVED TEST RESULT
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

    const keys = [
        "cosmos_test",
        "cosmos_test_result",
        "cosmosTestResult",
        "technicalTestResult"
    ];

    for (const key of keys) {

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

    const fields = [
        "percentage",
        "scorePercentage",
        "percent",
        "resultPercentage",
        "finalPercentage",
        "percentageScore"
    ];

    for (const field of fields) {

        const value = test[field];

        if (value !== undefined && value !== null && value !== "") {

            const number = Number(value);

            if (Number.isFinite(number)) {
                return Math.max(0, Math.min(100, number));
            }
        }
    }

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

    if (Number.isFinite(score) && Number.isFinite(total) && total > 0) {
        return Math.max(
            0,
            Math.min(100, Math.round((score / total) * 100))
        );
    }

    return 0;
}


/* =========================================================
   CHECK TEST PASS
   ========================================================= */

function hasPassedTechnicalTest(test) {

    if (!test || typeof test !== "object") {
        return false;
    }

    if (test.passed === false || test.passed === "false") {
        return false;
    }

    return getTestPercentage(test) >= 60;
}


/* =========================================================
   GET SAVED CAREER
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
   DISPLAY TEXT
   ========================================================= */

function setText(id, value) {

    const element = document.getElementById(id);

    if (element) {
        element.textContent = String(value ?? "");
    }
}


/* =========================================================
   SHOW MESSAGE
   ========================================================= */

function showCertificateMessage(messageText, url, buttonText) {

    const loading = document.getElementById("certificateLoading");
    const notEligible = document.getElementById("notEligible");
    const message = document.getElementById("notEligibleMessage");
    const certificateArea = document.getElementById("certificateArea");

    if (loading) loading.style.display = "none";

    if (certificateArea) certificateArea.style.display = "none";

    if (notEligible) notEligible.style.display = "block";

    if (message) message.textContent = messageText;

    const link = notEligible?.querySelector("a");

    if (link) {
        link.href = url;
        link.textContent = buttonText;
    }
}


/* =========================================================
   SAVE CERTIFICATE TO SUPABASE
   ========================================================= */

async function saveCertificateToDatabase(supabase, certificate, user) {

    if (!user?.id) {
        console.warn("Certificate save skipped: Student ID missing.");
        return;
    }

    const { error } = await supabase
        .from("certificates")
        .upsert(
            {
                certificate_id: certificate.certificateId,
                user_id: user.id,
                student_name: certificate.studentName,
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
        console.error("Certificate save failed:", error.message);
        throw error;
    }

    console.log("COSMOS certificate saved successfully.");
}


/* =========================================================
   DOWNLOAD CERTIFICATE AS PDF
   ========================================================= */

async function downloadCertificate() {

    const certificateCard = document.querySelector(".certificate-card");
    const downloadButton = document.getElementById("downloadButton");

    if (!certificateCard) {
        alert("Certificate not found.");
        return;
    }

    if (typeof html2pdf !== "function") {
        alert("PDF tool did not load. Please refresh the page.");
        return;
    }

    const studentName =
        document.getElementById("studentName")?.textContent.trim() ||
        "Student";

    const certificateId =
        document.getElementById("certificateNumber")?.textContent.trim() ||
        "Certificate";

    const safeName = `${studentName}-${certificateId}`
        .replace(/[^A-Za-z0-9_-]+/g, "-");

    const filename = `COSMOS-Certificate-${safeName}.pdf`;

    const originalText =
        downloadButton?.textContent || "Download / Save PDF";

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
                mode: ["avoid-all", "css", "legacy"]
            }
        };

        const pdfBlob = await html2pdf()
            .set(options)
            .from(certificateCard)
            .outputPdf("blob");

        if (!(pdfBlob instanceof Blob) || pdfBlob.size === 0) {
            throw new Error("PDF file is empty.");
        }

        const downloadUrl = URL.createObjectURL(pdfBlob);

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

        console.error("PDF download failed:", error);
        alert("Unable to create PDF. Please try again.");

    } finally {

        if (downloadButton) {
            downloadButton.disabled = false;
            downloadButton.textContent = originalText;
        }
    }
}
