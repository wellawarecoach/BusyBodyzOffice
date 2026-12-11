import { initializePageSearch } from './pages/navigation.js';
import { communicationsPage, initializeCommunications } from './pages/communications.js';
import { calendarPage, initializeCalendar } from "./pages/calendar.js";
import { dashboardPage, initializeBusinessDashboard } from "./pages/dashboard.js";
import { clientsPage } from "./pages/clients.js";
import { servicesPage, initializeServices, openClientServices } from "./pages/services.js";
import { invoicesPage, initializeInvoiceLedger } from "./pages/invoices.js";
import { marketingPage } from "./pages/marketing.js";
import { reportsPage, initializeBusinessReports } from "./pages/reports.js";
import { settingsPage, initializeSettings } from "./pages/settings.js";
import { getClientProfilePage } from "./pages/client-profile.js";
import { getClientPersonalInformationPage } from "./pages/client-personal-information.js";
import { getClientProgramsPage } from "./pages/client-programs.js";
import { getClientAssessmentsPage } from "./pages/client-assessments.js";
import { getAssessmentTemplatesPage } from "./pages/assessment-templates.js";
console.log(
    "Electron bridge:",
    window.busyBodyz?.appName,
    window.busyBodyz?.version
);
const pageMeta = {
    calendar: ["Calendar", "Manage appointments and scheduling."],
    dashboard: ["Dashboard", "Your BusyBodyz command centre."],
    clients: ["Clients", "Manage client profiles, notes, goals, assessments, and progress."],
    services: ["Services", "Manage services, pricing, packages, and categories."],
    invoices: ["Invoices", "Create invoices, track payments, and monitor outstanding balances."],
    communications: ["Communications", "Prepare appointment and invoice reminders and review contact history."],
    marketing: ["Marketing", "Track campaigns, physician outreach, leads, and results."],
    reports: ["Reports", "Review invoicing, payments, and attendance."],
    settings: ["Settings", "View your data profile and manage backups and recovery."]
};

const pages = {
    calendar: calendarPage,
    dashboard: dashboardPage,
    clients: clientsPage,
    services: servicesPage,
    invoices: invoicesPage,
    communications: communicationsPage,
    marketing: marketingPage,
    reports: reportsPage,
    settings: settingsPage
};

function loadPage(pageName, focusHeading = true) {
    document.getElementById("workspace").innerHTML = pages[pageName]();

    const heading = document.getElementById("page-title");
    heading.textContent = pageMeta[pageName][0];
    document.getElementById("page-subtitle").textContent = pageMeta[pageName][1];

    document.querySelectorAll(".sidebar button").forEach((button) => {
        button.classList.remove("active");
        button.removeAttribute("aria-current");
    });

    const activeSidebarButton = document.querySelector(
        `[data-page="${pageName}"]`
    );

    if (activeSidebarButton) {
        activeSidebarButton.classList.add("active");
        activeSidebarButton.setAttribute("aria-current", "page");
    }
    if (focusHeading) {
        window.scrollTo(0, 0);
        heading.focus({ preventScroll: true });
    }
    if (pageName === "settings") initializeSettings();
    if (pageName === "dashboard") initializeBusinessDashboard(() => loadPage("reports"));
    if (pageName === "reports") initializeBusinessReports();
    if (pageName === "communications") initializeCommunications();
    if (pageName === "calendar") initializeCalendar();
    if (pageName === "services") initializeServices();
    if (pageName === "invoices") {
        initializeInvoicePage();
        initializeInvoiceLedger();
    }
    if (pageName === "clients") {
        initializeClientsPage();
    }
}
async function initializeClientsPage() {
    const addClientButton = document.getElementById(
        "add-client-button"
    );

    const cancelClientButton = document.getElementById(
        "cancel-client-button"
    );

    const clientFormPanel = document.getElementById(
        "client-form-panel"
    );

    const firstNameInput = document.getElementById(
        "client-first-name"
    );

    const clientForm = document.getElementById(
        "client-form"
    );

    const clientEmptyState = document.getElementById(
        "client-list-empty-state"
    );

    const clientList = document.getElementById(
        "client-list"
    );

    if (
        !addClientButton ||
        !cancelClientButton ||
        !clientFormPanel ||
        !clientForm ||
        !clientEmptyState ||
        !clientList
    ) {
        return;
    }

    function renderClientCard(client) {
        const clientCard = document.createElement("div");

        clientCard.className = "client-card";
        clientCard.dataset.clientId = client.id;

        clientCard.innerHTML = `
      
    <div class="client-card-header">
        <h3>
            ${client.firstName} ${client.lastName}
        </h3>

        <span class="client-status">
            Active
        </span>
    </div>

    <div class="client-card-body">

        <p><strong>Email:</strong>
        ${client.email || "—"}</p>

        <p><strong>Phone:</strong>
        ${client.phone || "—"}</p>

    </div>

    <div class="client-card-footer">

        <button
            class="secondary-btn client-view-button"
            data-client-id="${client.id}"
        >
            View Profile
        </button>

    </div>
`;
        const viewButton = clientCard.querySelector(".client-view-button");

        viewButton.addEventListener("click", () => {
            const workspace = document.getElementById("workspace");

            workspace.innerHTML = getClientProfilePage(client);

            initializeClientProfilePage(client);
        });

        return clientCard;
    }
    try {
        const result = await window.busyBodyz.getClients();

        if (result.success && result.clients.length > 0) {
            result.clients.forEach((client) => {
                const clientCard = renderClientCard(client);
                clientList.appendChild(clientCard);
            });

            clientEmptyState.hidden = true;
            clientList.hidden = false;
        }
    } catch (error) {
        console.error("Unable to load clients:", error);
    }
    addClientButton.addEventListener("click", () => {
        clientFormPanel.hidden = false;

        if (firstNameInput) {
            firstNameInput.focus();
        }
    });

    cancelClientButton.addEventListener("click", () => {
        clientForm.reset();
        clientFormPanel.hidden = true;
    });

    clientForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const saveButton = clientForm.querySelector('[type="submit"]');
        if (saveButton.disabled) return;
        saveButton.disabled = true;

        const firstName = document
            .getElementById("client-first-name")
            .value
            .trim();

        const lastName = document
            .getElementById("client-last-name")
            .value
            .trim();

        const email = document
            .getElementById("client-email")
            .value
            .trim();

        const phone = document
            .getElementById("client-phone")
            .value
            .trim();

        try {
            const result = await window.busyBodyz.saveClient({
                firstName,
                lastName,
                email,
                phone
            });

            if (!result.success) {
                alert(
                    result.message ||
                    "Unable to save the client."
                );

                return;
            }

            if (!clientList.isConnected) return;
            const clientCard = renderClientCard(result.client);
            clientList.appendChild(clientCard);

            clientEmptyState.hidden = true;
            clientList.hidden = false;

            clientForm.reset();
            clientFormPanel.hidden = true;
            clientCard.querySelector(".client-view-button").focus();
        } catch (error) {
            console.error("Unable to save client:", error);
        } finally {
            saveButton.disabled = false;
        }
    });
}
async function initializeInvoicePage() {
    const chooseFolderButton = document.getElementById(
        "choose-invoice-folder"
    );

    const folderStatus = document.getElementById(
        "invoice-folder-status"
    );
    const clientNameInput = document.getElementById(
        "invoice-client-name"
    );

    const createClientFolderButton = document.getElementById(
        "create-client-folder"
    );

    const clientFolderStatus = document.getElementById(
        "client-folder-status"
    );
    if (!chooseFolderButton || !folderStatus) {
        return;
    }
    try {
        const savedFolder =
            await window.busyBodyz.getInvoiceFolder();

        if (savedFolder.success) {
            folderStatus.textContent =
                `Invoice folder: ${savedFolder.folderPath}`;
        }
    } catch (error) {
        console.error(
            "Unable to load saved invoice folder:",
            error
        );
    }
    chooseFolderButton.addEventListener("click", async () => {
        folderStatus.textContent = "Opening folder selector...";

        try {
            const result =
                await window.busyBodyz.chooseInvoiceFolder();

            if (result.canceled) {
                folderStatus.textContent =
                    "Folder selection canceled.";
                return;
            }

            if (!result.success) {
                folderStatus.textContent =
                    "Unable to select invoice folder.";
                return;
            }

            folderStatus.textContent =
                `Invoice folder: ${result.folderPath}`;
        } catch (error) {
            console.error(
                "Unable to choose invoice folder:",
                error
            );

            folderStatus.textContent =
                "An error occurred while selecting the folder.";
        }
    });
    if (
        clientNameInput &&
        createClientFolderButton &&
        clientFolderStatus
    ) {
        createClientFolderButton.addEventListener(
            "click",
            async () => {
                const clientName =
                    clientNameInput.value.trim();

                clientFolderStatus.textContent =
                    "Creating client folder...";

                try {
                    const result =
                        await window.busyBodyz
                            .createClientInvoiceFolder(
                                clientName
                            );

                    if (!result.success) {
                        clientFolderStatus.textContent =
                            result.message;
                        return;
                    }

                    clientFolderStatus.textContent =
                        `Client folder created: ${result.folderPath}`;

                    clientNameInput.value = "";
                } catch (error) {
                    console.error(
                        "Unable to create client folder:",
                        error
                    );

                    clientFolderStatus.textContent =
                        "An error occurred while creating the folder.";
                }
            }
        );
    }
}
function initializeClientProfilePage(client) {
    document.getElementById("client-services-button")?.addEventListener("click", () => {
        openClientServices(client, () => {
            document.getElementById("workspace").innerHTML = getClientProfilePage(client);
            initializeClientProfilePage(client);
        });
    });
    const backButton = document.getElementById(
        "back-to-clients-button"
    );
    const programsButton = document.getElementById(
        "programs-button"
    );
    const assessmentsButton = document.getElementById(
        "assessments-button"
    );
    const personalInformationButton = document.getElementById(
        "personal-information-button"
    );
    if (!backButton) {
        return;
    }

    backButton.addEventListener("click", () => {
        loadPage("clients");
    });
    function initializeClientPersonalInformationPage(client) {
        const backButton = document.getElementById(
            "back-to-client-profile-button"
        );
        const editButton = document.getElementById(
            "edit-client-information-button"
        );

        const cancelButton = document.getElementById(
            "cancel-client-information-button"
        );

        const informationDisplay = document.getElementById(
            "client-information-display"
        );

        const informationForm = document.getElementById(
            "client-information-form"
        );
        const firstNameInput = document.getElementById(
            "client-first-name-input"
        );

        const lastNameInput = document.getElementById(
            "client-last-name-input"
        );

        const emailInput = document.getElementById(
            "client-email-input"
        );

        const phoneInput = document.getElementById(
            "client-phone-input"
        );

        const addressInput = document.getElementById(
            "client-address-input"
        );
        const saveButton = document.getElementById(
            "save-client-information-button"
        );
        if (!backButton) {
            return;
        }

        backButton.addEventListener("click", () => {
            const workspace = document.getElementById("workspace");

            workspace.innerHTML = getClientProfilePage(client);

            initializeClientProfilePage(client);
        });
        if (
            editButton &&
            cancelButton &&
            informationDisplay &&
            informationForm
        ) {
            editButton.addEventListener("click", () => {
                informationDisplay.classList.add("hidden");
                informationForm.classList.remove("hidden");
                editButton.classList.add("hidden");
                cancelButton.classList.remove("hidden");
            });

            cancelButton.addEventListener("click", () => {
                informationDisplay.classList.remove("hidden");
                informationForm.classList.add("hidden");
                editButton.classList.remove("hidden");
                cancelButton.classList.add("hidden");
            });
        }
        console.log("Personal information elements:", {
            informationForm,
            firstNameInput,
            lastNameInput,
            emailInput,
            phoneInput,
            addressInput
        });
        if (
            saveButton &&
            firstNameInput &&
            lastNameInput &&
            emailInput &&
            phoneInput &&
            addressInput
        ) {
            saveButton.addEventListener("click", async () => {
                const updatedClient = {
                    ...client,
                    firstName: firstNameInput.value.trim(),
                    lastName: lastNameInput.value.trim(),
                    email: emailInput.value.trim(),
                    phone: phoneInput.value.trim(),
                    address: addressInput.value.trim()
                };

                try {
                    const result =
                        await window.busyBodyz.updateClient(updatedClient);

                    if (!result.success) {
                        alert(
                            result.message ||
                            result.error ||
                            "Unable to update the client."
                        );

                        return;
                    }

                    const savedClient = result.client;

                    const workspace =
                        document.getElementById("workspace");

                    workspace.innerHTML =
                        getClientPersonalInformationPage(savedClient);

                    initializeClientPersonalInformationPage(savedClient);
                } catch (error) {
                    console.error(
                        "Unable to update client information:",
                        error
                    );

                    alert(
                        "An unexpected error occurred while updating the client."
                    );
                }
            });
        }
    }
    function initializeClientProgramsPage(client) {
        const backButton = document.getElementById(
            "back-to-client-profile-button"
        );

        const addProgramButton = document.getElementById(
            "add-client-program-button"
        );

        const cancelProgramButton = document.getElementById(
            "cancel-client-program-button"
        );

        const programFormPanel = document.getElementById(
            "client-program-form-panel"
        );

        const programForm = document.getElementById(
            "client-program-form"
        );

        const programNameInput = document.getElementById(
            "client-program-name"
        );
        const programFormHeading = document.querySelector(
            "#client-program-form .form-section-heading h3"
        );

        const saveProgramButton = document.getElementById(
            "save-client-program-button"
        );
        if (!backButton) {
            return;
        }

        backButton.addEventListener("click", () => {
            const workspace =
                document.getElementById("workspace");

            workspace.innerHTML =
                getClientProfilePage(client);

            initializeClientProfilePage(client);
        });

        if (
            addProgramButton &&
            programFormPanel &&
            programForm
        ) {
            addProgramButton.addEventListener("click", () => {
                programForm.reset();

                delete programForm.dataset.editingProgramId;

                if (programFormHeading) {
                    programFormHeading.textContent =
                        "Add Program";
                }

                if (saveProgramButton) {
                    saveProgramButton.textContent =
                        "Save Program";
                }

                programFormPanel.classList.remove("hidden");

                if (programNameInput) {
                    programNameInput.focus();
                }
            });
        }

        if (
            cancelProgramButton &&
            programFormPanel &&
            programForm
        ) {
            cancelProgramButton.addEventListener("click", () => {
                programForm.reset();

                delete programForm.dataset.editingProgramId;

                if (programFormHeading) {
                    programFormHeading.textContent =
                        "Add Program";
                }

                if (saveProgramButton) {
                    saveProgramButton.textContent =
                        "Save Program";
                }

                programFormPanel.classList.add("hidden");
            });
        }
        if (programForm) {
            programForm.addEventListener("submit", async (event) => {
                event.preventDefault();

                const programName = document
                    .getElementById("client-program-name")
                    .value
                    .trim();

                const programType = document
                    .getElementById("client-program-type")
                    .value
                    .trim();

                const startDate = document
                    .getElementById("client-program-start-date")
                    .value
                    .trim();

                const endDate = document
                    .getElementById("client-program-end-date")
                    .value
                    .trim();
                if (
                    startDate &&
                    endDate &&
                    endDate < startDate
                ) {
                    alert(
                        "End Date cannot be earlier than Start Date."
                    );

                    return;
                }
                const status = document
                    .getElementById("client-program-status")
                    .value
                    .trim();

                const notes = document
                    .getElementById("client-program-notes")
                    .value
                    .trim();

                const editingProgramId =
                    programForm.dataset.editingProgramId || "";

                try {
                    let result;

                    if (editingProgramId) {
                        result =
                            await window.busyBodyz.updateClientProgram({
                                clientId: client.id,
                                programId: editingProgramId,
                                program: {
                                    programName,
                                    programType,
                                    startDate,
                                    endDate,
                                    status,
                                    notes
                                }
                            });
                    } else {
                        result =
                            await window.busyBodyz.addClientProgram({
                                clientId: client.id,
                                program: {
                                    programName,
                                    programType,
                                    startDate,
                                    endDate,
                                    status,
                                    notes
                                }
                            });
                    }

                    if (!result.success) {
                        alert(
                            result.error ||
                            "Unable to save the program."
                        );

                        return;
                    }

                    const updatedClient =
                        result.client;

                    const workspace =
                        document.getElementById("workspace");

                    workspace.innerHTML =
                        getClientProgramsPage(updatedClient);

                    initializeClientProgramsPage(
                        updatedClient
                    );
                } catch (error) {
                    console.error(
                        "Unable to save client program:",
                        error
                    );

                    alert(
                        "An unexpected error occurred while saving the program."
                    );
                }
            });
        }
        const editProgramButtons =
            document.querySelectorAll(
                ".edit-client-program-button"
            );

        editProgramButtons.forEach((button) => {
            button.addEventListener("click", () => {
                const programId =
                    button.dataset.programId;

                if (!programId) {
                    return;
                }

                const programs =
                    Array.isArray(client.programs)
                        ? client.programs
                        : [];

                const program = programs.find(
                    (item) => item.id === programId
                );

                if (!program) {
                    alert("Program not found.");
                    return;
                }

                const programNameInput =
                    document.getElementById(
                        "client-program-name"
                    );

                const programTypeInput =
                    document.getElementById(
                        "client-program-type"
                    );

                const startDateInput =
                    document.getElementById(
                        "client-program-start-date"
                    );

                const endDateInput =
                    document.getElementById(
                        "client-program-end-date"
                    );

                const statusInput =
                    document.getElementById(
                        "client-program-status"
                    );

                const notesInput =
                    document.getElementById(
                        "client-program-notes"
                    );

                if (
                    !programFormPanel ||
                    !programForm ||
                    !programNameInput ||
                    !programTypeInput ||
                    !startDateInput ||
                    !endDateInput ||
                    !statusInput ||
                    !notesInput
                ) {
                    return;
                }

                programForm.dataset.editingProgramId =
                    program.id;
                if (programFormHeading) {
                    programFormHeading.textContent =
                        "Edit Program";
                }

                if (saveProgramButton) {
                    saveProgramButton.textContent =
                        "Update Program";
                }
                programNameInput.value =
                    program.programName || "";

                programTypeInput.value =
                    program.programType || "";

                startDateInput.value =
                    program.startDate || "";

                endDateInput.value =
                    program.endDate || "";

                statusInput.value =
                    program.status || "Active";

                notesInput.value =
                    program.notes || "";

                programFormPanel.classList.remove(
                    "hidden"
                );

                programNameInput.focus();
            });
        });
        const deleteProgramButtons =
            document.querySelectorAll(
                ".delete-client-program-button"
            );

        deleteProgramButtons.forEach((button) => {
            button.addEventListener("click", async () => {
                const programId =
                    button.dataset.programId;

                if (!programId) {
                    return;
                }

                const confirmed = confirm(
                    "Delete this program?"
                );

                if (!confirmed) {
                    return;
                }

                try {
                    const result =
                        await window.busyBodyz.deleteClientProgram({
                            clientId: client.id,
                            programId
                        });

                    if (!result.success) {
                        alert(
                            result.error ||
                            "Unable to delete the program."
                        );

                        return;
                    }

                    const updatedClient =
                        result.client;

                    const workspace =
                        document.getElementById("workspace");

                    workspace.innerHTML =
                        getClientProgramsPage(updatedClient);

                    initializeClientProgramsPage(
                        updatedClient
                    );
                } catch (error) {
                    console.error(
                        "Unable to delete client program:",
                        error
                    );

                    alert(
                        "An unexpected error occurred while deleting the program."
                    );
                }
            });
        });
    }
    function initializeClientAssessmentsPage(client) {
        const backButton = document.getElementById(
            "back-to-client-profile-button"
        );

        const manageTemplatesButton = document.getElementById(
            "manage-assessment-templates-button"
        );

        const addAssessmentButton = document.getElementById(
            "add-client-assessment-button"
        );

        const assessmentsList = document.getElementById(
            "client-assessments-list"
        );
        // Assessment progress chart container.

        const assessmentProgressPanel =
            document.createElement("div");

        assessmentProgressPanel.id =
            "assessment-progress-panel";

        assessmentProgressPanel.className =
            "assessment-progress-panel";

        assessmentProgressPanel.hidden =
            true;
        // Progress chart button.

        const showProgressButton =
            document.createElement("button");

        showProgressButton.type =
            "button";

        showProgressButton.className =
            "secondary-btn";

        showProgressButton.textContent =
            "View Progress Chart";

        showProgressButton.addEventListener(
            "click",
            () => {
                const isHidden =
                    assessmentProgressPanel.hidden;

                assessmentProgressPanel.hidden =
                    !isHidden;

                showProgressButton.textContent =
                    isHidden
                        ? "Hide Progress Chart"
                        : "View Progress Chart";
            }
        );
        if (assessmentsList) {

            assessmentsList.before(
                showProgressButton
            );

            showProgressButton.after(
                assessmentProgressPanel
            );
        }
        // Batch 17A — Open client assessment folder.

        if (assessmentsList) {

            const openAssessmentFolderButton =
                document.createElement("button");

            openAssessmentFolderButton.type =
                "button";

            openAssessmentFolderButton.className =
                "secondary-btn";

            openAssessmentFolderButton.textContent =
                "Open Assessment Folder";

            openAssessmentFolderButton.addEventListener(
                "click",
                async () => {

                    const clientName = [
                        client.firstName,
                        client.lastName
                    ]
                        .filter(Boolean)
                        .join(" ")
                        .trim();

                    if (!clientName) {
                        alert("Client name is unavailable.");
                        return;
                    }

                    try {
                        const result =
                            await window.busyBodyz
                                .openClientAssessmentFolder(
                                    clientName
                                );

                        if (!result?.success) {
                            alert(
                                result?.error ||
                                "Unable to open assessment folder."
                            );
                        }

                    } catch (error) {
                        console.error(
                            "Unable to open assessment folder:",
                            error
                        );

                        alert(
                            "Unable to open assessment folder."
                        );
                    }
                }
            );

            assessmentsList.before(
                openAssessmentFolderButton
            );
        }
        // Batch 17C — View saved assessment reports.

        if (assessmentsList) {

            const viewSavedReportsButton =
                document.createElement("button");

            viewSavedReportsButton.type = "button";
            viewSavedReportsButton.className = "secondary-btn";
            viewSavedReportsButton.textContent =
                "View Saved Reports";

            const savedReportsPanel =
                document.createElement("div");

            savedReportsPanel.className =
                "assessment-progress-panel";

            savedReportsPanel.hidden = true;
            // Batch 18C.1 — Refresh saved assessment reports.

            const refreshReportsButton =
                document.createElement("button");

            refreshReportsButton.type = "button";

            refreshReportsButton.className =
                "secondary-btn";

            refreshReportsButton.textContent =
                "Refresh Reports";

            refreshReportsButton.style.marginLeft =
                "8px";

            refreshReportsButton.hidden = true;
            // Batch 18G.1 — Remember report viewing preferences.

            let savedReportSearch = "";
            let savedReportSort = "newest";
            refreshReportsButton.addEventListener(
                "click",
                () => {

                    if (
                        viewSavedReportsButton.disabled ||
                        savedReportsPanel.hidden
                    ) {
                        return;
                    }

                    // Remember current search and sort selections.

                    savedReportSearch =
                        savedReportsPanel.querySelector(
                            'input[aria-label="Search saved assessment reports"]'
                        )?.value || "";

                    savedReportSort =
                        savedReportsPanel.querySelector(
                            'select[aria-label="Sort saved assessment reports"]'
                        )?.value || "newest";

                    savedReportsPanel.hidden = true;

                    viewSavedReportsButton.click();
                }
            );
            viewSavedReportsButton.addEventListener(
                "click",
                async () => {

                    if (!savedReportsPanel.hidden) {
                        savedReportsPanel.hidden = true;
                        refreshReportsButton.hidden = true;
                        viewSavedReportsButton.textContent =
                            "View Saved Reports";
                        return;
                    }

                    const clientName = [
                        client.firstName,
                        client.lastName
                    ]
                        .filter(Boolean)
                        .join(" ")
                        .trim();

                    savedReportsPanel.replaceChildren();

                    const heading =
                        document.createElement("h3");

                    heading.textContent =
                        "Saved Assessment Reports";

                    savedReportsPanel.appendChild(heading);

                    viewSavedReportsButton.disabled = true;
                    viewSavedReportsButton.textContent =
                        "Loading Reports...";

                    try {

                        const result =
                            await window.busyBodyz
                                .getClientAssessmentReports(
                                    clientName
                                );

                        if (!result?.success) {
                            throw new Error(
                                result?.error ||
                                "Unable to retrieve reports."
                            );
                        }

                        const reports =
                            Array.isArray(result.reports)
                                ? result.reports
                                : [];

                        if (reports.length === 0) {

                            const emptyMessage =
                                document.createElement("p");

                            emptyMessage.textContent =
                                "No saved assessment PDFs found.";

                            savedReportsPanel.appendChild(
                                emptyMessage
                            );

                        } else {

                            // Batch 18E.1 — Search saved reports.

                            const searchInput =
                                document.createElement("input");

                            searchInput.type = "search";

                            searchInput.placeholder =
                                "Search reports by filename...";

                            searchInput.setAttribute(
                                "aria-label",
                                "Search saved assessment reports"
                            );

                            searchInput.style.cssText =
                                "width:100%;" +
                                "max-width:400px;" +
                                "padding:10px;" +
                                "margin:12px 0;" +
                                "border:1px solid #ccc;" +
                                "border-radius:6px;";

                            savedReportsPanel.appendChild(
                                searchInput
                            );
                            // Batch 18F.1 — Sort saved assessment reports.

                            const sortSelect =
                                document.createElement("select");

                            sortSelect.setAttribute(
                                "aria-label",
                                "Sort saved assessment reports"
                            );

                            sortSelect.style.cssText =
                                "display:block;" +
                                "padding:10px;" +
                                "margin:0 0 16px 0;" +
                                "border:1px solid #ccc;" +
                                "border-radius:6px;";

                            [
                                ["newest", "Newest First"],
                                ["oldest", "Oldest First"],
                                ["name", "Filename A-Z"]
                            ].forEach(([value, label]) => {

                                const option =
                                    document.createElement("option");

                                option.value = value;
                                option.textContent = label;

                                sortSelect.appendChild(option);
                            });

                            savedReportsPanel.appendChild(
                                sortSelect
                            );
                            const list =
                                document.createElement("ul");
                            // Batch 18F.1 — Reorder existing report cards.

                            const sortReportCards = () => {

                                const cards =
                                    Array.from(list.children);

                                cards.sort((a, b) => {

                                    const reportA = a.reportData;
                                    const reportB = b.reportData;

                                    if (sortSelect.value === "name") {
                                        return reportA.fileName.localeCompare(
                                            reportB.fileName,
                                            undefined,
                                            { sensitivity: "base" }
                                        );
                                    }

                                    const dateA =
                                        new Date(reportA.modifiedAt).getTime();

                                    const dateB =
                                        new Date(reportB.modifiedAt).getTime();

                                    if (sortSelect.value === "oldest") {
                                        return dateA - dateB;
                                    }

                                    return dateB - dateA;
                                });

                                cards.forEach((card) => {
                                    list.appendChild(card);
                                });
                            };

                            sortSelect.addEventListener(
                                "change",
                                sortReportCards
                            );
                            // Batch 18E.2 — No search results message.

                            const noMatchesMessage =
                                document.createElement("p");

                            noMatchesMessage.textContent =
                                "No reports match your search.";

                            noMatchesMessage.hidden = true;

                            savedReportsPanel.appendChild(
                                noMatchesMessage
                            );
                            // Batch 18H.1 — Saved report counter.

                            const reportCounter =
                                document.createElement("p");

                            reportCounter.style.cssText =
                                "font-size:13px;" +
                                "color:#666;" +
                                "margin:8px 0 12px 0;";

                            reportCounter.textContent =
                                `Showing ${reports.length} of ${reports.length} reports`;

                            savedReportsPanel.appendChild(
                                reportCounter
                            );
                            searchInput.addEventListener(
                                "input",
                                () => {

                                    const searchTerm =
                                        searchInput.value
                                            .trim()
                                            .toLowerCase();

                                    let matchCount = 0;

                                    Array.from(
                                        list.children
                                    ).forEach((item) => {

                                        const filename =
                                            item.querySelector("strong")
                                                ?.textContent
                                                ?.toLowerCase() || "";

                                        const matches =
                                            filename.includes(searchTerm);

                                        item.hidden = !matches;

                                        if (matches) {
                                            matchCount++;
                                        }
                                    });

                                    noMatchesMessage.hidden =
                                        matchCount > 0;
                                    // Update the visible report count.

                                    reportCounter.textContent =
                                        `Showing ${matchCount} of ${list.children.length} reports`;
                                }
                            );

                            reports.forEach((report) => {
                                // Batch 18D.1 — Report card layout.

                                const item =
                                    document.createElement("li");
                                // Store report information for sorting.
                                item.reportData = report;
                                item.style.cssText =
                                    "list-style:none;" +
                                    "border:1px solid #ccc;" +
                                    "border-radius:8px;" +
                                    "padding:16px;" +
                                    "margin-bottom:12px;";

                                const date =
                                    new Date(
                                        report.modifiedAt
                                    ).toLocaleString();

                                const sizeKB =
                                    (
                                        report.sizeBytes / 1024
                                    ).toFixed(1);

                                const reportDetails =
                                    document.createElement("div");

                                reportDetails.style.marginBottom =
                                    "12px";

                                const reportName =
                                    document.createElement("strong");

                                reportName.textContent =
                                    report.fileName;

                                const reportMetadata =
                                    document.createElement("div");

                                reportMetadata.style.cssText =
                                    "font-size:13px;" +
                                    "color:#666;" +
                                    "margin-top:4px;";

                                reportMetadata.textContent =
                                    `Modified: ${date} | ${sizeKB} KB`;

                                reportDetails.append(
                                    reportName,
                                    reportMetadata
                                );

                                item.appendChild(
                                    reportDetails
                                );

                                // Batch 17C.6 — Open saved PDF.

                                const openPdfButton =
                                    document.createElement("button");

                                openPdfButton.type =
                                    "button";

                                openPdfButton.className =
                                    "secondary-btn";

                                openPdfButton.textContent =
                                    "Open PDF";

                                openPdfButton.style.marginLeft =
                                    "12px";

                                openPdfButton.addEventListener(
                                    "click",
                                    async () => {

                                        openPdfButton.disabled = true;

                                        try {

                                            const result =
                                                await window.busyBodyz
                                                    .openClientAssessmentReport({
                                                        clientName,
                                                        fileName: report.fileName
                                                    });

                                            if (!result?.success) {
                                                alert(
                                                    result?.error ||
                                                    "Unable to open PDF."
                                                );
                                            }

                                        } catch (error) {

                                            console.error(
                                                "Unable to open saved PDF:",
                                                error
                                            );

                                            alert(
                                                "An unexpected error occurred while opening the PDF."
                                            );

                                        } finally {

                                            openPdfButton.disabled = false;
                                        }
                                    }
                                );

                                item.appendChild(
                                    openPdfButton
                                );
                                // Batch 18A.3 — Rename saved PDF.

                                const renamePdfButton =
                                    document.createElement("button");

                                renamePdfButton.type = "button";

                                renamePdfButton.className =
                                    "secondary-btn";

                                renamePdfButton.textContent =
                                    "Rename PDF";

                                renamePdfButton.style.marginLeft =
                                    "8px";

                                renamePdfButton.addEventListener(
                                    "click",
                                    async () => {

                                        // Batch 18A fix — Electron-compatible
                                        // filename entry and confirmation.

                                        const renameForm =
                                            document.createElement("div");

                                        renameForm.style.cssText =
                                            "margin:12px 0;padding:12px;" +
                                            "border:1px solid #ccc;" +
                                            "border-radius:8px;";

                                        const renameLabel =
                                            document.createElement("p");

                                        renameLabel.textContent =
                                            "Enter the new PDF filename:";

                                        const renameInput =
                                            document.createElement("input");

                                        renameInput.type = "text";
                                        renameInput.value =
                                            report.fileName;

                                        renameInput.style.cssText =
                                            "width:100%;max-width:450px;" +
                                            "padding:8px;box-sizing:border-box;";

                                        const renameActions =
                                            document.createElement("div");

                                        renameActions.style.marginTop =
                                            "10px";

                                        const saveRenameButton =
                                            document.createElement("button");

                                        saveRenameButton.type = "button";
                                        saveRenameButton.className =
                                            "secondary-btn";
                                        saveRenameButton.textContent =
                                            "Confirm Rename";

                                        const cancelRenameButton =
                                            document.createElement("button");

                                        cancelRenameButton.type = "button";
                                        cancelRenameButton.className =
                                            "secondary-btn";
                                        cancelRenameButton.textContent =
                                            "Cancel";
                                        cancelRenameButton.style.marginLeft =
                                            "8px";

                                        renameActions.append(
                                            saveRenameButton,
                                            cancelRenameButton
                                        );

                                        renameForm.append(
                                            renameLabel,
                                            renameInput,
                                            renameActions
                                        );

                                        item.appendChild(renameForm);

                                        renamePdfButton.disabled = true;

                                        const newFileName =
                                            await new Promise((resolve) => {

                                                saveRenameButton.addEventListener(
                                                    "click",
                                                    () => {
                                                        const value =
                                                            renameInput.value.trim();

                                                        if (
                                                            !value ||
                                                            value === report.fileName
                                                        ) {
                                                            return;
                                                        }

                                                        resolve(value);
                                                    },
                                                    { once: true }
                                                );

                                                cancelRenameButton.addEventListener(
                                                    "click",
                                                    () => resolve(null),
                                                    { once: true }
                                                );
                                            });

                                        renameForm.remove();
                                        renamePdfButton.disabled = false;

                                        if (newFileName === null) {
                                            return;
                                        }

                                        renamePdfButton.disabled = true;

                                        try {

                                            const result =
                                                await window.busyBodyz
                                                    .renameClientAssessmentReport({
                                                        clientName,
                                                        fileName:
                                                            report.fileName,
                                                        newFileName:
                                                            newFileName.trim()
                                                    });

                                            if (!result?.success) {
                                                alert(
                                                    result?.error ||
                                                    "Unable to rename PDF."
                                                );
                                                return;
                                            }

                                            report.fileName =
                                                result.fileName;

                                            const updatedDate =
                                                new Date(
                                                    report.modifiedAt
                                                ).toLocaleString();

                                            const updatedSize =
                                                (
                                                    report.sizeBytes / 1024
                                                ).toFixed(1);

                                            reportName.textContent =
                                                report.fileName;

                                            reportMetadata.textContent =
                                                `Modified: ${updatedDate} | ` +
                                                `${updatedSize} KB`;

                                            // Batch 18F.2 — Re-sort after renaming.
                                            sortReportCards();

                                            // Reapply the current filename search.
                                            searchInput.dispatchEvent(
                                                new Event("input")
                                            );

                                            // Batch 18F.3 — Non-blocking rename confirmation.

                                            const renameSuccessMessage =
                                                document.createElement("div");

                                            renameSuccessMessage.textContent =
                                                "PDF renamed successfully.";

                                            renameSuccessMessage.style.cssText =
                                                "color:#267a3e;" +
                                                "font-size:13px;" +
                                                "margin-top:8px;";

                                            reportDetails.appendChild(
                                                renameSuccessMessage
                                            );
                                        } catch (error) {

                                            console.error(
                                                "Unable to rename PDF:",
                                                error
                                            );

                                            alert(
                                                "An unexpected error occurred " +
                                                "while renaming the PDF."
                                            );

                                        } finally {

                                            renamePdfButton.disabled = false;
                                        }
                                    }
                                );

                                item.appendChild(
                                    renamePdfButton
                                );
                                // Batch 18B.3 — Delete saved PDF.

                                const deletePdfButton =
                                    document.createElement("button");

                                deletePdfButton.type = "button";

                                deletePdfButton.className =
                                    "secondary-btn";

                                deletePdfButton.textContent =
                                    "Delete PDF";

                                deletePdfButton.style.marginLeft =
                                    "8px";

                                deletePdfButton.addEventListener(
                                    "click",
                                    () => {

                                        if (
                                            item.querySelector(
                                                ".delete-pdf-confirmation"
                                            )
                                        ) {
                                            return;
                                        }

                                        const confirmationPanel =
                                            document.createElement("div");

                                        confirmationPanel.className =
                                            "delete-pdf-confirmation";

                                        confirmationPanel.style.cssText =
                                            "margin:12px 0;padding:12px;" +
                                            "border:1px solid #ccc;" +
                                            "border-radius:8px;";

                                        const message =
                                            document.createElement("p");

                                        message.textContent =
                                            "Move this PDF to the Windows " +
                                            "Recycle Bin? " +
                                            report.fileName;

                                        const confirmButton =
                                            document.createElement("button");

                                        confirmButton.type = "button";
                                        confirmButton.className =
                                            "secondary-btn";
                                        confirmButton.textContent =
                                            "Yes, Move to Recycle Bin";

                                        const cancelButton =
                                            document.createElement("button");

                                        cancelButton.type = "button";
                                        cancelButton.className =
                                            "secondary-btn";
                                        cancelButton.textContent =
                                            "Cancel";
                                        cancelButton.style.marginLeft =
                                            "8px";

                                        confirmationPanel.append(
                                            message,
                                            confirmButton,
                                            cancelButton
                                        );

                                        item.appendChild(
                                            confirmationPanel
                                        );

                                        deletePdfButton.disabled = true;

                                        cancelButton.addEventListener(
                                            "click",
                                            () => {
                                                confirmationPanel.remove();
                                                deletePdfButton.disabled =
                                                    false;
                                            }
                                        );

                                        confirmButton.addEventListener(
                                            "click",
                                            async () => {

                                                confirmButton.disabled = true;
                                                cancelButton.disabled = true;

                                                try {

                                                    const result =
                                                        await window.busyBodyz
                                                            .deleteClientAssessmentReport({
                                                                clientName,
                                                                fileName:
                                                                    report.fileName
                                                            });

                                                    if (!result?.success) {
                                                        throw new Error(
                                                            result?.error ||
                                                            "Unable to delete PDF."
                                                        );
                                                    }

                                                    item.remove();
                                                    // Batch 18H.2 — Refresh report count after deletion.

                                                    const remainingReports =
                                                        list.children.length;

                                                    const visibleReports =
                                                        Array.from(list.children)
                                                            .filter((reportItem) => !reportItem.hidden)
                                                            .length;

                                                    reportCounter.textContent =
                                                        `Showing ${visibleReports} of ${remainingReports} reports`;

                                                    noMatchesMessage.hidden =
                                                        visibleReports > 0 || remainingReports === 0;
                                                    if (
                                                        list.children.length === 0
                                                    ) {

                                                        const emptyMessage =
                                                            document.createElement("p");

                                                        emptyMessage.textContent =
                                                            "No saved assessment PDFs found.";

                                                        list.replaceWith(
                                                            emptyMessage
                                                        );
                                                    }

                                                } catch (error) {

                                                    console.error(
                                                        "Unable to move PDF to Recycle Bin:",
                                                        error
                                                    );

                                                    alert(
                                                        error.message ||
                                                        "Unable to move PDF to Recycle Bin."
                                                    );

                                                    confirmationPanel.remove();

                                                    deletePdfButton.disabled =
                                                        false;

                                                } finally {

                                                    confirmButton.disabled =
                                                        false;

                                                    cancelButton.disabled =
                                                        false;
                                                }
                                            }
                                        );
                                    }
                                );

                                // Batch 18D.2 — Group report action buttons.

                                const reportActions =
                                    document.createElement("div");

                                reportActions.style.cssText =
                                    "display:flex;" +
                                    "flex-wrap:wrap;" +
                                    "align-items:center;" +
                                    "gap:8px;" +
                                    "margin-top:12px;";

                                openPdfButton.style.marginLeft = "0";
                                renamePdfButton.style.marginLeft = "0";
                                deletePdfButton.style.marginLeft = "0";

                                reportActions.append(
                                    openPdfButton,
                                    renamePdfButton,
                                    deletePdfButton
                                );

                                item.appendChild(reportActions);

                                list.appendChild(item);
                            });

                            savedReportsPanel.appendChild(
                                list
                            );

                        }

                    } catch (error) {

                        console.error(
                            "Unable to display saved reports:",
                            error
                        );

                        const errorMessage =
                            document.createElement("p");

                        errorMessage.textContent =
                            error.message ||
                            "Unable to load saved reports.";

                        savedReportsPanel.appendChild(
                            errorMessage
                        );

                    } finally {

                        viewSavedReportsButton.disabled = false;

                        viewSavedReportsButton.textContent =
                            "Hide Saved Reports";

                        savedReportsPanel.hidden = false;
                        refreshReportsButton.hidden = false;

                        // Batch 18G.1 — Restore search and sorting.

                        const restoredSearchInput =
                            savedReportsPanel.querySelector(
                                'input[aria-label="Search saved assessment reports"]'
                            );

                        const restoredSortSelect =
                            savedReportsPanel.querySelector(
                                'select[aria-label="Sort saved assessment reports"]'
                            );

                        if (restoredSortSelect) {

                            restoredSortSelect.value =
                                savedReportSort;

                            restoredSortSelect.dispatchEvent(
                                new Event("change")
                            );
                        }

                        if (restoredSearchInput) {

                            restoredSearchInput.value =
                                savedReportSearch;

                            restoredSearchInput.dispatchEvent(
                                new Event("input")
                            );
                        }
                    }
                }
            );

            assessmentsList.before(
                viewSavedReportsButton
            );

            viewSavedReportsButton.after(
                refreshReportsButton
            );

            refreshReportsButton.after(
                savedReportsPanel
            );
        }
        // Batch 15H.3A — Link existing assessments interface.

        if (assessmentsList) {

            // Create the button.

            const linkAssessmentsButton =
                document.createElement("button");

            linkAssessmentsButton.type =
                "button";

            linkAssessmentsButton.className =
                "secondary-btn";

            linkAssessmentsButton.textContent =
                "Link Existing Assessments";

            // Create the selection panel.

            const linkAssessmentsPanel =
                document.createElement("div");

            linkAssessmentsPanel.className =
                "assessment-progress-panel";

            linkAssessmentsPanel.hidden =
                true;

            const linkHeading =
                document.createElement("h3");

            linkHeading.textContent =
                "Link Existing Assessments";

            linkAssessmentsPanel.appendChild(
                linkHeading
            );

            const linkInstructions =
                document.createElement("p");

            linkInstructions.className =
                "assessment-template-description";

            linkInstructions.textContent =
                "Select independent assessments to prepare " +
                "a continuous assessment history. " +
                "No records will be changed during this step.";

            linkAssessmentsPanel.appendChild(
                linkInstructions
            );

            // Show only independent initial assessments.

            const independentAssessments =
                (Array.isArray(client.assessments)
                    ? client.assessments
                    : []
                )
                    .filter(
                        (assessment) =>
                            assessment.assessmentType !==
                            "Reassessment"
                    )
                    .sort(
                        (a, b) =>
                            Date.parse(a.createdAt || "") -
                            Date.parse(b.createdAt || "")
                    );

            // Create the assessment selection area.

            const linkSelectionArea =
                document.createElement("div");

            linkSelectionArea.className =
                "assessment-template-selection";

            linkAssessmentsPanel.appendChild(
                linkSelectionArea
            );

            // Create a preview area.

            const linkPreview =
                document.createElement("p");

            linkPreview.className =
                "assessment-template-meta";

            linkAssessmentsPanel.appendChild(
                linkPreview
            );

            const selectedAssessmentIds =
                new Set();

            // Batch 15H.3B — Validate selected assessment histories.

            function updateLinkPreview() {

                const selected =
                    independentAssessments.filter(
                        (assessment) =>
                            selectedAssessmentIds.has(
                                assessment.id
                            )
                    );

                linkPreview.replaceChildren();

                const showMessage = (message) => {

                    const paragraph =
                        document.createElement("p");

                    paragraph.textContent =
                        message;

                    linkPreview.appendChild(
                        paragraph
                    );
                };

                // Require at least two assessments.

                if (selected.length === 0) {

                    showMessage(
                        "No assessments selected."
                    );

                    return;
                }

                if (selected.length === 1) {

                    showMessage(
                        "Select at least one additional assessment."
                    );

                    return;
                }

                // Confirm that every assessment uses
                // the same saved template.

                const templateId =
                    selected[0].templateId;

                const sameTemplate =
                    selected.every(
                        (assessment) =>
                            assessment.templateId ===
                            templateId
                    );

                if (
                    !templateId ||
                    !sameTemplate
                ) {

                    showMessage(
                        "These assessments cannot be linked. " +
                        "Select assessments from the same template."
                    );

                    return;
                }

                // Prevent existing assessment histories
                // from being silently reorganized.

                const allAssessments =
                    Array.isArray(client.assessments)
                        ? client.assessments
                        : [];

                const hasExistingLinks =
                    selected.some(
                        (assessment) =>
                            allAssessments.some(
                                (other) =>
                                    other.assessmentType ===
                                    "Reassessment" &&
                                    (
                                        other.parentAssessmentId ===
                                        assessment.id ||
                                        other.baselineAssessmentId ===
                                        assessment.id
                                    )
                            )
                    );

                if (hasExistingLinks) {

                    showMessage(
                        "One or more selected assessments already " +
                        "have linked reassessments. " +
                        "Existing histories cannot be reorganized " +
                        "using this linking tool."
                    );

                    return;
                }

                // Check question compatibility.

                const getQuestionStructure =
                    (assessment) => {

                        const questions =
                            Array.isArray(assessment.questions)
                                ? assessment.questions
                                : [];

                        return questions.map(
                            (question) => ({
                                id:
                                    question.id || "",

                                text:
                                    question.text || "",

                                responseType:
                                    question.responseType ||
                                    "text",

                                options:
                                    Array.isArray(question.options)
                                        ? question.options
                                        : []
                            })
                        );
                    };

                const baselineStructure =
                    JSON.stringify(
                        getQuestionStructure(
                            selected[0]
                        )
                    );

                const compatibleQuestions =
                    selected.every(
                        (assessment) =>
                            JSON.stringify(
                                getQuestionStructure(
                                    assessment
                                )
                            ) === baselineStructure
                    );

                if (!compatibleQuestions) {

                    showMessage(
                        "These assessments have different " +
                        "question structures. " +
                        "Check their questions, response types, " +
                        "and answer options before linking."
                    );

                    return;
                }

                // Check assessment dates.

                const validDates =
                    selected.every(
                        (assessment) =>
                            Number.isFinite(
                                Date.parse(
                                    assessment.createdAt ||
                                    ""
                                )
                            )
                    );

                if (!validDates) {

                    showMessage(
                        "One or more assessments have an " +
                        "invalid completion date. " +
                        "The assessment sequence cannot be determined."
                    );

                    return;
                }

                // Establish chronological order.

                const orderedAssessments =
                    [...selected].sort(
                        (a, b) =>
                            Date.parse(a.createdAt) -
                            Date.parse(b.createdAt)
                    );

                const hasDuplicateTimestamps =
                    orderedAssessments.some(
                        (assessment, index) =>
                            index > 0 &&
                            Date.parse(
                                assessment.createdAt
                            ) ===
                            Date.parse(
                                orderedAssessments[
                                    index - 1
                                ].createdAt
                            )
                    );

                if (hasDuplicateTimestamps) {

                    showMessage(
                        "Two or more selected assessments " +
                        "have the same completion timestamp. " +
                        "Their reassessment order must be " +
                        "confirmed before linking."
                    );

                    return;
                }

                // Display the validated sequence.

                const heading =
                    document.createElement("strong");

                heading.textContent =
                    "Proposed Assessment History";

                linkPreview.appendChild(
                    heading
                );

                orderedAssessments.forEach(
                    (assessment, index) => {

                        const row =
                            document.createElement("p");

                        const sequenceLabel =
                            index === 0
                                ? "Baseline"
                                : `Reassessment #${index}`;

                        const date =
                            new Date(
                                assessment.createdAt
                            ).toLocaleString();

                        row.textContent =
                            `${sequenceLabel} — ${date}`;

                        linkPreview.appendChild(
                            row
                        );
                    }
                );

                showMessage(
                    "Compatibility checks passed. " +
                    "No assessment records have been changed."
                );

                return true;
            }
            // Batch 15H.3E — Save linked assessment history.

            const saveLinkingButton =
                document.createElement("button");

            saveLinkingButton.type =
                "button";

            saveLinkingButton.className =
                "primary-btn";

            saveLinkingButton.textContent =
                "Save Linked Assessments";

            saveLinkingButton.disabled =
                true;

            linkAssessmentsPanel.appendChild(
                saveLinkingButton
            );

            saveLinkingButton.addEventListener(
                "click",
                async () => {

                    // Run the existing compatibility checks.

                    const isValid =
                        updateLinkPreview();

                    if (isValid !== true) {
                        alert(
                            "The selected assessments cannot be linked. " +
                            "Review the validation message before saving."
                        );

                        return;
                    }

                    // Collect selected assessments in chronological order.

                    const selected =
                        independentAssessments.filter(
                            (assessment) =>
                                selectedAssessmentIds.has(
                                    assessment.id
                                )
                        );

                    if (selected.length < 2) {
                        alert(
                            "Select at least two assessments."
                        );

                        return;
                    }

                    const baseline =
                        selected[0];

                    const latest =
                        selected[selected.length - 1];

                    const baselineDate =
                        new Date(
                            baseline.createdAt
                        ).toLocaleString();

                    const latestDate =
                        new Date(
                            latest.createdAt
                        ).toLocaleString();

                    // Require confirmation before modifying records.

                    const confirmed =
                        confirm(
                            `Link ${selected.length} assessments?\n\n` +
                            `Baseline: ${baselineDate}\n` +
                            `Latest: ${latestDate}\n\n` +
                            "The selected assessments will become " +
                            "one continuous assessment history.\n\n" +
                            "Original responses, questions and " +
                            "assessment dates will be preserved.\n\n" +
                            "Do you want to continue?"
                        );

                    if (!confirmed) {
                        return;
                    }

                    // Prevent repeated clicks while saving.

                    saveLinkingButton.disabled =
                        true;

                    saveLinkingButton.textContent =
                        "Saving...";

                    try {

                        const result =
                            await window.busyBodyz
                                .linkClientAssessments({
                                    clientId:
                                        client.id,

                                    assessmentIds:
                                        selected.map(
                                            (assessment) =>
                                                assessment.id
                                        )
                                });

                        if (
                            !result ||
                            !result.success
                        ) {
                            alert(
                                result?.error ||
                                "Unable to link the selected assessments."
                            );

                            saveLinkingButton.disabled =
                                false;

                            saveLinkingButton.textContent =
                                "Save Linked Assessments";

                            return;
                        }

                        // Refresh the assessment history
                        // using the updated client record.

                        const workspace =
                            document.getElementById(
                                "workspace"
                            );

                        workspace.innerHTML =
                            getClientAssessmentsPage(
                                result.client
                            );

                        initializeClientAssessmentsPage(
                            result.client
                        );

                    } catch (error) {

                        console.error(
                            "Unable to link assessments:",
                            error
                        );

                        alert(
                            "An unexpected error occurred while " +
                            "linking the selected assessments."
                        );

                        saveLinkingButton.disabled =
                            false;

                        saveLinkingButton.textContent =
                            "Save Linked Assessments";
                    }
                }
            );
            // Group assessments by their saved template.

            const assessmentGroups =
                new Map();

            independentAssessments.forEach(
                (assessment) => {

                    const templateId =
                        assessment.templateId || "";

                    if (!assessmentGroups.has(templateId)) {

                        assessmentGroups.set(
                            templateId,
                            []
                        );
                    }

                    assessmentGroups.get(
                        templateId
                    ).push(
                        assessment
                    );
                }
            );

            // Render assessments in each group.

            assessmentGroups.forEach(
                (group, templateId) => {

                    const groupHeading =
                        document.createElement("h4");

                    groupHeading.textContent =
                        group[0].templateName ||
                        "Assessment";

                    linkSelectionArea.appendChild(
                        groupHeading
                    );

                    group.forEach(
                        (assessment, index) => {

                            const row =
                                document.createElement("label");

                            row.style.display =
                                "flex";

                            row.style.alignItems =
                                "center";

                            row.style.gap =
                                "12px";

                            row.style.marginBottom =
                                "12px";

                            const checkbox =
                                document.createElement("input");

                            checkbox.type =
                                "checkbox";

                            checkbox.value =
                                assessment.id;
                            // Identify initial assessments that already
                            // have reassessments linked to them.

                            const allClientAssessments =
                                Array.isArray(client.assessments)
                                    ? client.assessments
                                    : [];

                            const hasLinkedReassessments =
                                allClientAssessments.some(
                                    (other) =>
                                        other.assessmentType ===
                                        "Reassessment" &&
                                        (
                                            other.parentAssessmentId ===
                                            assessment.id ||
                                            other.baselineAssessmentId ===
                                            assessment.id
                                        )
                                );

                            // Prevent existing assessment histories
                            // from being reorganized.

                            checkbox.disabled =
                                hasLinkedReassessments;
                            const date =
                                assessment.createdAt
                                    ? new Date(
                                        assessment.createdAt
                                    ).toLocaleString()
                                    : "Date unavailable";

                            const description =
                                document.createElement("span");

                            description.textContent =
                                hasLinkedReassessments
                                    ? `Initial Assessment ${index + 1} — ${date} • Already Linked`
                                    : `Initial Assessment ${index + 1} — ${date} • Available for Linking`;
                            if (hasLinkedReassessments) {

                                row.style.opacity =
                                    "0.55";

                                row.style.cursor =
                                    "not-allowed";

                                description.style.color =
                                    "#64748b";

                            } else {

                                row.style.cursor =
                                    "pointer";
                            }
                            checkbox.addEventListener(
                                "change",
                                () => {

                                    if (checkbox.checked) {

                                        selectedAssessmentIds.add(
                                            assessment.id
                                        );

                                    } else {

                                        selectedAssessmentIds.delete(
                                            assessment.id
                                        );
                                    }

                                    updateLinkPreview();

                                    saveLinkingButton.disabled =
                                        selectedAssessmentIds.size < 2;
                                }
                            );
                            row.appendChild(
                                checkbox
                            );

                            row.appendChild(
                                description
                            );

                            linkSelectionArea.appendChild(
                                row
                            );
                        }
                    );
                }
            );

            if (
                independentAssessments.length === 0
            ) {

                linkSelectionArea.textContent =
                    "No independent assessments are available.";
            }

            updateLinkPreview();

            // Open and close the linking panel.

            linkAssessmentsButton.addEventListener(
                "click",
                () => {

                    const opening =
                        linkAssessmentsPanel.hidden;

                    linkAssessmentsPanel.hidden =
                        !opening;

                    linkAssessmentsButton.textContent =
                        opening
                            ? "Close Linking Panel"
                            : "Link Existing Assessments";

                    if (opening) {

                        assessmentProgressPanel.hidden =
                            true;

                        showProgressButton.textContent =
                            "View Progress Chart";
                    }
                }
            );

            // Insert the new interface above assessment history.

            assessmentProgressPanel.after(
                linkAssessmentsButton
            );

            linkAssessmentsButton.after(
                linkAssessmentsPanel
            );
        }
        // Prepare numeric assessment questions for progress tracking.

        const clientAssessments =
            Array.isArray(client.assessments)
                ? client.assessments
                : [];

        const numericQuestionMap =
            new Map();

        clientAssessments.forEach((assessment) => {

            const questions =
                Array.isArray(assessment.questions)
                    ? assessment.questions
                    : [];

            questions.forEach((question) => {

                if (
                    question.responseType !== "number"
                ) {
                    return;
                }

                const questionKey =
                    `${assessment.templateId}::${question.id}`;

                if (!numericQuestionMap.has(questionKey)) {

                    numericQuestionMap.set(questionKey, {
                        templateId: assessment.templateId,
                        templateName:
                            assessment.templateName || "Assessment",
                        questionId: question.id,
                        questionText:
                            question.text || "Numeric question"
                    });
                }
            });
        });

        // Create the chart heading.

        const progressHeading =
            document.createElement("h3");

        progressHeading.textContent =
            "Assessment Progress";

        assessmentProgressPanel.appendChild(
            progressHeading
        );

        // Create the question selector.

        const progressQuestionSelect =
            document.createElement("select");

        progressQuestionSelect.className =
            "client-assessment-response";

        const defaultOption =
            document.createElement("option");

        defaultOption.value = "";

        defaultOption.textContent =
            "Select a numeric assessment question";

        progressQuestionSelect.appendChild(
            defaultOption
        );

        numericQuestionMap.forEach((question, key) => {

            const option =
                document.createElement("option");

            option.value = key;

            option.textContent =
                `${question.templateName} — ${question.questionText}`;

            progressQuestionSelect.appendChild(
                option
            );
        });

        assessmentProgressPanel.appendChild(
            progressQuestionSelect
        );
        // Batch 15H — Progress history selector.

        const progressHistoryLabel =
            document.createElement("label");

        progressHistoryLabel.textContent =
            "Assessment History";

        progressHistoryLabel.className =
            "assessment-template-meta";

        const progressHistorySelect =
            document.createElement("select");

        progressHistorySelect.className =
            "client-assessment-response";

        progressHistorySelect.disabled = true;

        const historyPlaceholder =
            document.createElement("option");

        historyPlaceholder.value = "";

        historyPlaceholder.textContent =
            "Select a numeric question first";

        progressHistorySelect.appendChild(
            historyPlaceholder
        );

        assessmentProgressPanel.appendChild(
            progressHistoryLabel
        );

        assessmentProgressPanel.appendChild(
            progressHistorySelect
        );
        // Empty chart placeholder.

        const progressChartArea =
            document.createElement("div");

        progressChartArea.className =
            "assessment-progress-chart";

        progressChartArea.textContent =
            numericQuestionMap.size > 0
                ? "Select a question to view its progress."
                : "No numeric assessment questions are available.";

        assessmentProgressPanel.appendChild(
            progressChartArea
        );
        // Batch 15D — Numeric assessment progress chart.

        progressQuestionSelect.addEventListener(
            "change",
            () => {
                const selectedKey =
                    progressQuestionSelect.value;

                progressChartArea.innerHTML = "";

                if (!selectedKey) {
                    progressChartArea.textContent =
                        "Select a question to view its progress.";

                    return;
                }

                const selectedQuestion =
                    numericQuestionMap.get(selectedKey);

                if (!selectedQuestion) {
                    progressChartArea.textContent =
                        "Selected question was not found.";

                    return;
                }
                // Identify the original assessment for each saved record.

                const getHistoryId = (assessment) => {
                    if (
                        assessment.assessmentType !== "Reassessment"
                    ) {
                        return assessment.id;
                    }

                    if (assessment.baselineAssessmentId) {
                        return assessment.baselineAssessmentId;
                    }

                    let current = assessment;

                    const visitedIds = new Set();

                    while (
                        current?.parentAssessmentId &&
                        !visitedIds.has(current.id)
                    ) {
                        visitedIds.add(current.id);

                        const parent = clientAssessments.find(
                            (item) =>
                                item.id === current.parentAssessmentId
                        );

                        if (!parent) {
                            break;
                        }

                        current = parent;
                    }

                    return current.id;
                };

                // Find the independent initial assessments
                // associated with the selected numeric question.

                const initialAssessments =
                    clientAssessments.filter(
                        (assessment) => {

                            if (
                                assessment.assessmentType ===
                                "Reassessment"
                            ) {
                                return false;
                            }

                            if (
                                assessment.templateId !==
                                selectedQuestion.templateId
                            ) {
                                return false;
                            }

                            return Array.isArray(
                                assessment.questions
                            ) &&
                                assessment.questions.some(
                                    (question) =>
                                        question.id ===
                                        selectedQuestion.questionId &&
                                        question.responseType ===
                                        "number"
                                );
                        }
                    );

                // Display initial assessments chronologically.

                initialAssessments.sort(
                    (a, b) =>
                        Date.parse(a.createdAt || "") -
                        Date.parse(b.createdAt || "")
                );

                // Remember the selected history when
                // the chart is refreshed.

                const previousSelection =
                    progressHistorySelect.dataset.questionKey ===
                        selectedKey
                        ? progressHistorySelect.value
                        : "";

                progressHistorySelect.innerHTML = "";

                initialAssessments.forEach(
                    (assessment, index) => {

                        const option =
                            document.createElement("option");

                        option.value = assessment.id;

                        const date =
                            assessment.createdAt
                                ? new Date(
                                    assessment.createdAt
                                ).toLocaleString()
                                : "Date unavailable";

                        option.textContent =
                            `Initial Assessment ${index + 1} — ${date}`;

                        progressHistorySelect.appendChild(
                            option
                        );
                    }
                );

                progressHistorySelect.disabled =
                    initialAssessments.length === 0;

                progressHistorySelect.dataset.questionKey =
                    selectedKey;

                if (
                    initialAssessments.some(
                        (assessment) =>
                            assessment.id === previousSelection
                    )
                ) {
                    progressHistorySelect.value =
                        previousSelection;
                }

                const selectedHistoryId =
                    progressHistorySelect.value;

                if (!selectedHistoryId) {
                    progressChartArea.textContent =
                        "No assessment history is available for this question.";

                    return;
                }
                const results = [];

                clientAssessments.forEach((assessment) => {
                    if (
                        assessment.templateId !==
                        selectedQuestion.templateId ||
                        getHistoryId(assessment) !==
                        selectedHistoryId
                    ) {
                        return;
                    }
                    const questions =
                        Array.isArray(assessment.questions)
                            ? assessment.questions
                            : [];

                    const question =
                        questions.find(
                            (item) =>
                                item.id ===
                                selectedQuestion.questionId
                        );

                    if (!question) {
                        return;
                    }

                    const response =
                        String(
                            question.response ?? ""
                        ).trim();

                    if (response === "") {
                        return;
                    }

                    const value =
                        Number(response);

                    if (!Number.isFinite(value)) {
                        return;
                    }

                    const date =
                        new Date(assessment.createdAt);

                    if (
                        !Number.isFinite(date.getTime())
                    ) {
                        return;
                    }

                    results.push({
                        id: assessment.id,
                        date,
                        value
                    });
                });

                results.sort(
                    (a, b) =>
                        a.date.getTime() -
                        b.date.getTime()
                );

                if (results.length === 0) {
                    progressChartArea.textContent =
                        "No recorded numeric results are available for this question.";

                    return;
                }

                // Chart dimensions.
                // Increase chart width as more results are recorded.

                const width = Math.max(
                    720,
                    results.length * 110
                );

                const height = 300;
                const margin = {
                    top: 35,
                    right: 35,
                    bottom: 60,
                    left: 65
                };

                const chartWidth =
                    width -
                    margin.left -
                    margin.right;

                const chartHeight =
                    height -
                    margin.top -
                    margin.bottom;

                // Establish vertical axis range.

                const values =
                    results.map(
                        (result) => result.value
                    );

                let minimum =
                    Math.min(...values);

                let maximum =
                    Math.max(...values);

                if (minimum === maximum) {
                    const padding =
                        Math.max(
                            Math.abs(minimum) * 0.1,
                            1
                        );

                    minimum -= padding;
                    maximum += padding;
                } else {
                    const padding =
                        (maximum - minimum) * 0.1;

                    minimum -= padding;
                    maximum += padding;
                }

                const xPosition =
                    (index) =>
                        results.length === 1
                            ? margin.left +
                            chartWidth / 2
                            : margin.left +
                            index *
                            (
                                chartWidth /
                                (results.length - 1)
                            );

                const yPosition =
                    (value) =>
                        margin.top +
                        chartHeight -
                        (
                            (value - minimum) /
                            (maximum - minimum)
                        ) *
                        chartHeight;

                // Create SVG elements safely.

                const svgNamespace =
                    "http://www.w3.org/2000/svg";

                const createSvgElement =
                    (name, attributes = {}) => {
                        const element =
                            document.createElementNS(
                                svgNamespace,
                                name
                            );

                        Object.entries(attributes).forEach(
                            ([key, value]) => {
                                element.setAttribute(
                                    key,
                                    String(value)
                                );
                            }
                        );

                        return element;
                    };

                const svg =
                    createSvgElement("svg", {
                        viewBox: `0 0 ${width} ${height}`,
                        role: "img",
                        "aria-label":
                            `Progress chart for ${selectedQuestion.questionText}`
                    });

                svg.style.width = `${width}px`;
                svg.style.maxWidth = "none";
                svg.style.height = `${height}px`;
                svg.style.display = "block";

                // Allow charts with many results to scroll horizontally.

                progressChartArea.style.overflowX = "auto";
                progressChartArea.style.maxWidth = "100%";
                // Draw horizontal gridlines and value labels.

                const gridSteps = 4;

                for (
                    let step = 0;
                    step <= gridSteps;
                    step += 1
                ) {
                    const value =
                        minimum +
                        (
                            (maximum - minimum) *
                            step /
                            gridSteps
                        );

                    const y =
                        yPosition(value);

                    const gridline =
                        createSvgElement("line", {
                            x1: margin.left,
                            y1: y,
                            x2:
                                width -
                                margin.right,
                            y2: y,
                            stroke: "#dbe3eb",
                            "stroke-width": 1
                        });

                    svg.appendChild(gridline);

                    const label =
                        createSvgElement("text", {
                            x: margin.left - 12,
                            y: y + 4,
                            "text-anchor": "end",
                            "font-size": 12,
                            fill: "#64748b"
                        });

                    label.textContent =
                        Number(
                            value.toFixed(2)
                        ).toString();

                    svg.appendChild(label);
                }

                // Draw progress line.

                if (results.length > 1) {
                    const points =
                        results.map(
                            (result, index) =>
                                `${xPosition(index)},${yPosition(result.value)}`
                        ).join(" ");

                    const line =
                        createSvgElement("polyline", {
                            points,
                            fill: "none",
                            stroke: "#2563eb",
                            "stroke-width": 3,
                            "stroke-linecap": "round",
                            "stroke-linejoin": "round"
                        });

                    svg.appendChild(line);
                }

                // Draw data points, result labels and dates.

                results.forEach(
                    (result, index) => {
                        const x =
                            xPosition(index);

                        const y =
                            yPosition(result.value);

                        const point =
                            createSvgElement("circle", {
                                cx: x,
                                cy: y,
                                r: 5,
                                fill: "#2563eb",
                                stroke: "#ffffff",
                                "stroke-width": 2
                            });

                        // Display the exact result when hovering
                        // over a chart data point.

                        const pointTooltip =
                            createSvgElement("title");

                        pointTooltip.textContent =
                            `Test ${index + 1}
Value: ${result.value}
Date: ${result.date.toLocaleString()}`;

                        point.appendChild(
                            pointTooltip
                        );

                        svg.appendChild(
                            point
                        );
                        svg.appendChild(point);

                        const valueLabel =
                            createSvgElement("text", {
                                x,
                                y: y - 12,
                                "text-anchor": "middle",
                                "font-size": 12,
                                "font-weight": 600,
                                fill: "#1e293b"
                            });

                        valueLabel.textContent =
                            String(result.value);

                        svg.appendChild(valueLabel);

                        const dateLabel =
                            createSvgElement("text", {
                                x,
                                y: height - 30,
                                "text-anchor": "middle",
                                "font-size": 11,
                                fill: "#64748b"
                            });

                        dateLabel.textContent =
                            `Test ${index + 1}`;
                        svg.appendChild(dateLabel);
                    }
                );

                // Add the chart to the progress panel.

                progressChartArea.appendChild(svg);

                // Display assessment history beneath the progress chart.

                const resultCount =
                    document.createElement("p");

                resultCount.className =
                    "assessment-template-meta";

                resultCount.textContent =
                    `${results.length} recorded result${results.length === 1 ? "" : "s"}`;

                progressChartArea.appendChild(
                    resultCount
                );

                // Identify each result using its saved assessment record.

                const resultsHeading =
                    document.createElement("h4");

                resultsHeading.textContent =
                    "Recorded Assessment Results";

                progressChartArea.appendChild(
                    resultsHeading
                );

                const resultsTable =
                    document.createElement("table");

                resultsTable.className =
                    "assessment-progress-results-table";

                const tableHead =
                    document.createElement("thead");

                const headingRow =
                    document.createElement("tr");

                [
                    "Assessment",
                    "Date",
                    "Recorded Value"
                ].forEach((headingText) => {
                    const headingCell =
                        document.createElement("th");

                    headingCell.textContent =
                        headingText;

                    headingRow.appendChild(
                        headingCell
                    );
                });

                tableHead.appendChild(
                    headingRow
                );

                resultsTable.appendChild(
                    tableHead
                );

                const tableBody =
                    document.createElement("tbody");

                results.forEach((result) => {

                    const savedAssessment =
                        clientAssessments.find(
                            (assessment) =>
                                assessment.id === result.id
                        );

                    let assessmentLabel =
                        "Initial Assessment";

                    if (
                        savedAssessment?.assessmentType ===
                        "Reassessment"
                    ) {
                        let reassessmentNumber = 0;

                        let currentAssessment =
                            savedAssessment;

                        const visitedIds =
                            new Set();

                        while (
                            currentAssessment &&
                            currentAssessment.assessmentType ===
                            "Reassessment" &&
                            !visitedIds.has(
                                currentAssessment.id
                            )
                        ) {
                            visitedIds.add(
                                currentAssessment.id
                            );

                            reassessmentNumber += 1;

                            const parentId =
                                currentAssessment.parentAssessmentId ||
                                "";

                            currentAssessment =
                                clientAssessments.find(
                                    (assessment) =>
                                        assessment.id === parentId
                                );
                        }

                        assessmentLabel =
                            `Reassessment #${reassessmentNumber}`;
                    }

                    const row =
                        document.createElement("tr");

                    const assessmentCell =
                        document.createElement("td");

                    assessmentCell.textContent =
                        assessmentLabel;

                    const dateCell =
                        document.createElement("td");

                    dateCell.textContent =
                        result.date.toLocaleString();

                    const valueCell =
                        document.createElement("td");

                    valueCell.textContent =
                        String(result.value);

                    row.appendChild(
                        assessmentCell
                    );

                    row.appendChild(
                        dateCell
                    );

                    row.appendChild(
                        valueCell
                    );

                    tableBody.appendChild(
                        row
                    );
                });

                resultsTable.appendChild(
                    tableBody
                );

                progressChartArea.appendChild(
                    resultsTable
                );
            }
        );
        // Refresh the chart when a different
        // assessment history is selected.

        progressHistorySelect.addEventListener(
            "change",
            () => {
                progressQuestionSelect.dispatchEvent(
                    new Event("change")
                );
            }
        );
        if (assessmentsList) {
            const assessments =
                Array.isArray(client.assessments)
                    ? client.assessments
                    : [];

            assessmentsList.innerHTML = "";

            if (assessments.length === 0) {
                const emptyState =
                    document.createElement("div");

                emptyState.className =
                    "empty-state";

                const heading =
                    document.createElement("h3");

                heading.textContent =
                    "No assessments yet";

                const message =
                    document.createElement("p");

                message.textContent =
                    "This client does not currently have any saved assessments.";

                emptyState.appendChild(
                    heading
                );

                emptyState.appendChild(
                    message
                );

                assessmentsList.appendChild(
                    emptyState
                );
            } else {
                // Batch 19A.4.2 — Assessment history sorting selector.

                const historySortSelect =
                    document.createElement("select");

                historySortSelect.setAttribute(
                    "aria-label",
                    "Sort assessment history"
                );

                historySortSelect.style.cssText =
                    "display:block;" +
                    "padding:10px;" +
                    "margin:12px 0 16px 0;" +
                    "border:1px solid #ccc;" +
                    "border-radius:6px;";

                [
                    ["newest", "Newest First"],
                    ["oldest", "Oldest First"],
                    ["name", "Assessment Name A-Z"]
                ].forEach(([value, label]) => {

                    const option =
                        document.createElement("option");

                    option.value = value;
                    option.textContent = label;

                    historySortSelect.appendChild(option);
                });
                // Batch 19B.1.1 — Assessment history search field.

                const historySearchInput =
                    document.createElement("input");

                historySearchInput.type = "search";

                historySearchInput.placeholder =
                    "Search assessments by name...";

                historySearchInput.setAttribute(
                    "aria-label",
                    "Search assessment history by name"
                );

                historySearchInput.style.cssText =
                    "display:block;" +
                    "width:100%;" +
                    "max-width:400px;" +
                    "padding:10px;" +
                    "margin:12px 0;" +
                    "border:1px solid #ccc;" +
                    "border-radius:6px;" +
                    "box-sizing:border-box;";

                assessmentsList.appendChild(
                    historySearchInput
                );
                assessmentsList.appendChild(
                    historySortSelect
                );
                // Batch 19B.2.1 — Assessment type filter selector.

                const historyTypeSelect =
                    document.createElement("select");

                historyTypeSelect.setAttribute(
                    "aria-label",
                    "Filter assessment history by type"
                );

                historyTypeSelect.style.cssText =
                    "display:block;" +
                    "padding:10px;" +
                    "margin:12px 0 16px 0;" +
                    "border:1px solid #ccc;" +
                    "border-radius:6px;";

                [
                    ["all", "All Assessments"],
                    ["initial", "Initial Assessments Only"],
                    ["reassessment", "Reassessments Only"]
                ].forEach(([value, label]) => {

                    const option =
                        document.createElement("option");

                    option.value = value;
                    option.textContent = label;

                    historyTypeSelect.appendChild(option);
                });

                historyTypeSelect.value = "all";

                assessmentsList.appendChild(
                    historyTypeSelect
                );
                // Batch 19B.3.1 — Assessment category filter selector.

                const historyCategorySelect =
                    document.createElement("select");

                historyCategorySelect.setAttribute(
                    "aria-label",
                    "Filter assessment history by category"
                );

                historyCategorySelect.style.cssText =
                    "display:block;" +
                    "padding:10px;" +
                    "margin:12px 0 16px 0;" +
                    "border:1px solid #ccc;" +
                    "border-radius:6px;";

                const allCategoriesOption =
                    document.createElement("option");

                allCategoriesOption.value = "all";

                allCategoriesOption.textContent =
                    "All Categories";

                historyCategorySelect.appendChild(
                    allCategoriesOption
                );

                historyCategorySelect.value = "all";

                assessmentsList.appendChild(
                    historyCategorySelect
                );
                const sortedAssessments =
                    [...assessments].sort(
                        (assessmentA, assessmentB) => {
                            const dateA =
                                Date.parse(
                                    assessmentA?.createdAt ||
                                    ""
                                ) || 0;

                            const dateB =
                                Date.parse(
                                    assessmentB?.createdAt ||
                                    ""
                                ) || 0;

                            return dateB - dateA;
                        }
                    );

                sortedAssessments.forEach(
                    (assessment) => {
                        const card =
                            document.createElement(
                                "div"
                            );

                        card.className =
                            "assessment-template-card";
                        // Batch 19A.4.3 — Store assessment sorting information.

                        card.dataset.historyDate =
                            String(Date.parse(assessment.createdAt || "") || 0);

                        card.dataset.historyName =
                            assessment.templateName || "Assessment";
                        const header =
                            document.createElement(
                                "div"
                            );

                        header.className =
                            "assessment-template-card-header";

                        const titleArea =
                            document.createElement(
                                "div"
                            );

                        const title =
                            document.createElement(
                                "h3"
                            );

                        title.textContent =
                            assessment.templateName ||
                            "Assessment";

                        const meta =
                            document.createElement(
                                "p"
                            );

                        const category =
                            String(assessment.category || "").trim() ||
                            "Uncategorized";
                        // Batch 19B.3.2A — Assessment history category identifier.

                        card.dataset.historyCategory = category;
                        // Batch 19B.3.3A — Assessment history template identifier.

                        card.dataset.historyTemplateId =
                            assessment.templateId || "";
                        const version =
                            assessment.templateVersion ||
                            "1.0";
                        // Batch 19B.3.3A — Assessment history metadata identifiers.

                        meta.dataset.historyMeta = "true";

                        card.dataset.historyTypeLabel =
                            assessment.assessmentType === "Reassessment"
                                ? "Reassessment"
                                : "Initial Assessment";

                        card.dataset.historyVersion = version;
                        meta.textContent =
                            `${assessment.assessmentType === "Reassessment" ? "Reassessment" : "Initial Assessment"} • ${category} • Version ${version}`;

                        titleArea.appendChild(
                            title
                        );

                        titleArea.appendChild(
                            meta
                        );
                        // Batch 19A.2 — Display assessment date.

                        const historyDateElement =
                            document.createElement("p");

                        historyDateElement.textContent =
                            assessment.createdAt
                                ? `Date: ${new Date(assessment.createdAt).toLocaleDateString()}`
                                : "Date unavailable";

                        titleArea.appendChild(
                            historyDateElement
                        );;
                        const status =
                            document.createElement(
                                "span"
                            );

                        status.className =
                            "assessment-template-status";

                        const assessmentType =
                            assessment.assessmentType ||
                            "Assessment";
                        // Batch 19B.2.2 — Assessment history type identifier.

                        card.dataset.historyType =
                            assessmentType === "Reassessment"
                                ? "reassessment"
                                : "initial";
                        let reassessmentNumber = 0;

                        if (
                            assessmentType ===
                            "Reassessment"
                        ) {
                            let currentAssessment =
                                assessment;

                            const visitedIds =
                                new Set();

                            while (
                                currentAssessment &&
                                currentAssessment.assessmentType ===
                                "Reassessment" &&
                                !visitedIds.has(
                                    currentAssessment.id
                                )
                            ) {
                                visitedIds.add(
                                    currentAssessment.id
                                );

                                reassessmentNumber += 1;

                                const parentId =
                                    currentAssessment.parentAssessmentId ||
                                    "";

                                currentAssessment =
                                    assessments.find(
                                        (item) =>
                                            item.id === parentId
                                    );
                            }
                        }

                        status.textContent =
                            assessmentType ===
                                "Reassessment"
                                ? `Reassessment #${reassessmentNumber}`
                                : assessment.status ||
                                "Completed";
                        header.appendChild(
                            titleArea
                        );

                        header.appendChild(
                            status
                        );

                        card.appendChild(
                            header
                        );

                        const details =
                            document.createElement(
                                "p"
                            );

                        details.className =
                            "assessment-template-meta";

                        const questions =
                            Array.isArray(
                                assessment.questions
                            )
                                ? assessment.questions
                                : [];

                        const completedDate =
                            assessment.createdAt
                                ? new Date(
                                    assessment.createdAt
                                ).toLocaleDateString()
                                : "";

                        const historyAssessmentType =
                            assessment.assessmentType ||
                            "Assessment";

                        const typeLabel =
                            historyAssessmentType ===
                            "Reassessment"
                        // Batch 19A.3 — Simplify assessment card details.

                        details.textContent =
                            `${questions.length} ${questions.length === 1
                                ? "question"
                                : "questions"
                            }`;
                        card.appendChild(
                            details
                        );

                        const actions =
                            document.createElement(
                                "div"
                            );

                        actions.className =
                            "assessment-template-card-actions";

                        const viewButton =
                            document.createElement(
                                "button"
                            );

                        viewButton.type =
                            "button";

                        viewButton.className =
                            "secondary-btn";

                        viewButton.textContent =
                            "View Assessment";

                        viewButton.addEventListener(
                            "click",
                            () => {
                                // Close the progress chart when viewing an assessment.
                                assessmentProgressPanel.hidden = true;

                                showProgressButton.textContent =
                                    "View Progress Chart";
                                assessmentsList.innerHTML =
                                    "";

                                const assessmentView =
                                    document.createElement(
                                        "div"
                                    );

                                assessmentView.className =
                                    "client-assessment-form";

                                const title =
                                    document.createElement(
                                        "h3"
                                    );

                                title.textContent =
                                    assessment.templateName ||
                                    "Assessment";

                                assessmentView.appendChild(
                                    title
                                );

                                const meta =
                                    document.createElement(
                                        "p"
                                    );

                                meta.className =
                                    "assessment-template-meta";

                                meta.textContent =
                                    `${assessment.category ||
                                    "Uncategorized"
                                    } • Version ${assessment.templateVersion ||
                                    "1.0"
                                    }`;

                                assessmentView.appendChild(
                                    meta
                                );

                                const completedDate =
                                    assessment.createdAt
                                        ? new Date(
                                            assessment.createdAt
                                        ).toLocaleString()
                                        : "";

                                const isReassessment =
                                    assessment.assessmentType ===
                                    "Reassessment";

                                if (isReassessment) {
                                    const type =
                                        document.createElement(
                                            "p"
                                        );

                                    type.className =
                                        "assessment-template-meta";

                                    let reassessmentNumber = 0;

                                    let currentAssessment =
                                        assessment;

                                    const visitedIds =
                                        new Set();

                                    while (
                                        currentAssessment &&
                                        currentAssessment.assessmentType ===
                                        "Reassessment" &&
                                        !visitedIds.has(
                                            currentAssessment.id
                                        )
                                    ) {
                                        visitedIds.add(
                                            currentAssessment.id
                                        );

                                        reassessmentNumber += 1;

                                        const nextParentId =
                                            currentAssessment.parentAssessmentId ||
                                            "";

                                        currentAssessment =
                                            assessments.find(
                                                (item) =>
                                                    item.id === nextParentId
                                            );
                                    }

                                    type.textContent =
                                        `Reassessment #${reassessmentNumber}`;

                                    assessmentView.appendChild(
                                        type
                                    );

                                    const baselineId =
                                        assessment.baselineAssessmentId ||
                                        assessment.parentAssessmentId ||
                                        "";

                                    const baselineAssessment =
                                        assessments.find(
                                            (item) =>
                                                item.id === baselineId
                                        );

                                    const parentId =
                                        assessment.parentAssessmentId ||
                                        "";

                                    const parentAssessment =
                                        assessments.find(
                                            (item) =>
                                                item.id === parentId
                                        );

                                    if (baselineAssessment) {
                                        const baselineDate =
                                            baselineAssessment.createdAt
                                                ? new Date(
                                                    baselineAssessment.createdAt
                                                ).toLocaleString()
                                                : "";

                                        const baseline =
                                            document.createElement(
                                                "p"
                                            );

                                        baseline.className =
                                            "assessment-template-meta";

                                        baseline.textContent =
                                            baselineDate
                                                ? `Baseline: ${baselineAssessment.templateName || "Assessment"} • ${baselineDate}`
                                                : `Baseline: ${baselineAssessment.templateName || "Assessment"}`;

                                        assessmentView.appendChild(
                                            baseline
                                        );
                                    }

                                    if (
                                        parentAssessment &&
                                        parentAssessment.id !==
                                        baselineAssessment?.id
                                    ) {
                                        let parentReassessmentNumber = 0;

                                        let currentParent =
                                            parentAssessment;

                                        const visitedParentIds =
                                            new Set();

                                        while (
                                            currentParent &&
                                            currentParent.assessmentType ===
                                            "Reassessment" &&
                                            !visitedParentIds.has(
                                                currentParent.id
                                            )
                                        ) {
                                            visitedParentIds.add(
                                                currentParent.id
                                            );

                                            parentReassessmentNumber += 1;

                                            const nextParentId =
                                                currentParent.parentAssessmentId ||
                                                "";

                                            currentParent =
                                                assessments.find(
                                                    (item) =>
                                                        item.id === nextParentId
                                                );
                                        }

                                        const previousDate =
                                            parentAssessment.createdAt
                                                ? new Date(
                                                    parentAssessment.createdAt
                                                ).toLocaleString()
                                                : "";

                                        const previous =
                                            document.createElement(
                                                "p"
                                            );

                                        previous.className =
                                            "assessment-template-meta";

                                        previous.textContent =
                                            previousDate
                                                ? `Previous: Reassessment #${parentReassessmentNumber} • ${previousDate}`
                                                : `Previous: Reassessment #${parentReassessmentNumber}`;

                                        assessmentView.appendChild(
                                            previous
                                        );
                                    }

                                    if (completedDate) {
                                        const date =
                                            document.createElement(
                                                "p"
                                            );

                                        date.className =
                                            "assessment-template-meta";

                                        date.textContent =
                                            `Completed ${completedDate}`;

                                        assessmentView.appendChild(
                                            date
                                        );
                                    }

                                    const numericQuestions =
                                        Array.isArray(
                                            assessment.questions
                                        )
                                            ? assessment.questions.filter(
                                                (question) =>
                                                    question.responseType ===
                                                    "number"
                                            )
                                            : [];

                                    if (
                                        numericQuestions.length > 0 &&
                                        baselineAssessment
                                    ) {
                                        const baselineQuestions =
                                            Array.isArray(
                                                baselineAssessment.questions
                                            )
                                                ? baselineAssessment.questions
                                                : [];

                                        let increasedCount = 0;
                                        let decreasedCount = 0;
                                        let unchangedCount = 0;

                                        numericQuestions.forEach(
                                            (question, index) => {
                                                const baselineQuestion =
                                                    baselineQuestions.find(
                                                        (item) =>
                                                            item.id ===
                                                            question.id
                                                    ) ||
                                                    baselineQuestions[index] ||
                                                    null;

                                                if (!baselineQuestion) {
                                                    return;
                                                }

                                                // Do not treat unanswered questions as zero.
                                                const baselineResponse =
                                                    String(
                                                        baselineQuestion.response ?? ""
                                                    ).trim();

                                                const currentResponse =
                                                    String(
                                                        question.response ?? ""
                                                    ).trim();

                                                if (
                                                    baselineResponse === "" ||
                                                    currentResponse === ""
                                                ) {
                                                    return;
                                                }

                                                const baselineValue =
                                                    Number(baselineResponse);

                                                const currentValue =
                                                    Number(currentResponse);
                                                if (
                                                    !Number.isFinite(
                                                        baselineValue
                                                    ) ||
                                                    !Number.isFinite(
                                                        currentValue
                                                    )
                                                ) {
                                                    return;
                                                }

                                                if (
                                                    currentValue >
                                                    baselineValue
                                                ) {
                                                    increasedCount += 1;
                                                } else if (
                                                    currentValue <
                                                    baselineValue
                                                ) {
                                                    decreasedCount += 1;
                                                } else {
                                                    unchangedCount += 1;
                                                }
                                            }
                                        );

                                        const summary =
                                            document.createElement(
                                                "div"
                                            );

                                        summary.className =
                                            "assessment-template-protocol-preview";

                                        const summaryHeading =
                                            document.createElement(
                                                "strong"
                                            );

                                        summaryHeading.textContent =
                                            "Numeric Progress Summary";

                                        const summaryText =
                                            document.createElement(
                                                "p"
                                            );

                                        summaryText.className =
                                            "assessment-template-description";

                                        summaryText.textContent =
                                            `Increased: ${increasedCount} • Decreased: ${decreasedCount} • Unchanged: ${unchangedCount}`;

                                        summary.appendChild(
                                            summaryHeading
                                        );

                                        summary.appendChild(
                                            summaryText
                                        );

                                        assessmentView.appendChild(
                                            summary
                                        );
                                    }

                                } else {
                                    const type =
                                        document.createElement(
                                            "p"
                                        );

                                    type.className =
                                        "assessment-template-meta";

                                    type.textContent =
                                        "Initial Assessment";

                                    assessmentView.appendChild(
                                        type
                                    );

                                    if (completedDate) {
                                        const date =
                                            document.createElement(
                                                "p"
                                            );

                                        date.className =
                                            "assessment-template-meta";

                                        date.textContent =
                                            `Completed ${completedDate}`;

                                        assessmentView.appendChild(
                                            date
                                        );
                                    }
                                }
                                if (
                                    assessment.description
                                ) {
                                    const description =
                                        document.createElement(
                                            "p"
                                        );

                                    description.className =
                                        "assessment-template-description";

                                    description.textContent =
                                        assessment.description;

                                    assessmentView.appendChild(
                                        description
                                    );
                                }

                                if (
                                    assessment.protocol
                                ) {
                                    const protocolSection =
                                        document.createElement(
                                            "div"
                                        );

                                    protocolSection.className =
                                        "assessment-template-protocol-preview";

                                    const protocolHeading =
                                        document.createElement(
                                            "strong"
                                        );

                                    protocolHeading.textContent =
                                        "Assessment Protocol / Instructions";

                                    const protocolText =
                                        document.createElement(
                                            "p"
                                        );

                                    protocolText.className =
                                        "assessment-template-description";

                                    protocolText.textContent =
                                        assessment.protocol;

                                    protocolSection.appendChild(
                                        protocolHeading
                                    );

                                    protocolSection.appendChild(
                                        protocolText
                                    );

                                    assessmentView.appendChild(
                                        protocolSection
                                    );
                                }

                                const savedQuestions =
                                    Array.isArray(
                                        assessment.questions
                                    )
                                        ? assessment.questions
                                        : [];

                                savedQuestions.forEach(
                                    (
                                        question,
                                        index
                                    ) => {
                                        const questionSection =
                                            document.createElement(
                                                "div"
                                            );

                                        questionSection.className =
                                            "client-assessment-question";

                                        const questionHeading =
                                            document.createElement(
                                                "strong"
                                            );

                                        questionHeading.textContent =
                                            `Question ${index + 1
                                            }: ${question.text ||
                                            ""
                                            }`;

                                        questionSection.appendChild(
                                            questionHeading
                                        );

                                        if (
                                            question.instructions
                                        ) {
                                            const instructions =
                                                document.createElement(
                                                    "p"
                                                );

                                            instructions.className =
                                                "assessment-template-description";

                                            instructions.textContent =
                                                question.instructions;

                                            questionSection.appendChild(
                                                instructions
                                            );
                                        }
                                        const isReassessment =
                                            assessment.assessmentType ===
                                            "Reassessment";

                                        if (isReassessment) {
                                            const baselineId =
                                                assessment.baselineAssessmentId ||
                                                assessment.parentAssessmentId ||
                                                "";

                                            const baselineAssessment =
                                                assessments.find(
                                                    (item) =>
                                                        item.id === baselineId
                                                );
                                            const parentId =
                                                assessment.parentAssessmentId ||
                                                "";

                                            const parentAssessment =
                                                assessments.find(
                                                    (item) =>
                                                        item.id === parentId
                                                );

                                            const hasPreviousReassessment =
                                                parentAssessment &&
                                                parentAssessment.id !==
                                                baselineAssessment?.id;
                                            const baselineQuestions =
                                                Array.isArray(
                                                    baselineAssessment?.questions
                                                )
                                                    ? baselineAssessment.questions
                                                    : [];

                                            const baselineQuestion =
                                                baselineQuestions.find(
                                                    (baselineItem) =>
                                                        baselineItem.id ===
                                                        question.id
                                                ) ||
                                                baselineQuestions[index] ||
                                                null;
                                            const parentQuestions =
                                                Array.isArray(
                                                    parentAssessment?.questions
                                                )
                                                    ? parentAssessment.questions
                                                    : [];

                                            const parentQuestion =
                                                parentQuestions.find(
                                                    (parentItem) =>
                                                        parentItem.id ===
                                                        question.id
                                                ) ||
                                                parentQuestions[index] ||
                                                null;
                                            const baselineLabel =
                                                document.createElement(
                                                    "p"
                                                );

                                            baselineLabel.className =
                                                "assessment-template-meta";

                                            baselineLabel.textContent =
                                                "Baseline Response";

                                            questionSection.appendChild(
                                                baselineLabel
                                            );

                                            const baselineResponse =
                                                document.createElement(
                                                    "p"
                                                );

                                            baselineResponse.className =
                                                "assessment-template-description";

                                            baselineResponse.textContent =
                                                baselineQuestion?.response ||
                                                "No baseline response recorded.";

                                            questionSection.appendChild(
                                                baselineResponse
                                            );

                                            if (
                                                hasPreviousReassessment &&
                                                parentQuestion
                                            ) {
                                                const previousLabel =
                                                    document.createElement(
                                                        "p"
                                                    );

                                                previousLabel.className =
                                                    "assessment-template-meta";

                                                previousLabel.textContent =
                                                    "Previous Reassessment";

                                                questionSection.appendChild(
                                                    previousLabel
                                                );

                                                const previousResponse =
                                                    document.createElement(
                                                        "p"
                                                    );

                                                previousResponse.className =
                                                    "assessment-template-description";

                                                previousResponse.textContent =
                                                    parentQuestion.response ||
                                                    "No previous reassessment response recorded.";

                                                questionSection.appendChild(
                                                    previousResponse
                                                );
                                            }

                                            const reassessmentLabel =
                                                document.createElement(
                                                    "p"
                                                );

                                            reassessmentLabel.className =
                                                "assessment-template-meta";

                                            reassessmentLabel.textContent =
                                                hasPreviousReassessment
                                                    ? "Current Reassessment"
                                                    : "Reassessment Response";

                                            questionSection.appendChild(
                                                reassessmentLabel
                                            );

                                            const reassessmentResponse =
                                                document.createElement(
                                                    "p"
                                                );

                                            reassessmentResponse.className =
                                                "assessment-template-description";

                                            reassessmentResponse.textContent =
                                                question.response ||
                                                "No reassessment response recorded.";

                                            questionSection.appendChild(
                                                reassessmentResponse
                                            );
                                            const responseType =
                                                question.responseType ||
                                                "text";

                                            if (
                                                responseType === "number" &&
                                                baselineQuestion &&
                                                String(
                                                    baselineQuestion.response ?? ""
                                                ).trim() !== "" &&
                                                String(
                                                    question.response ?? ""
                                                ).trim() !== ""
                                            ) {
                                                const baselineNumber =
                                                    Number(
                                                        baselineQuestion.response
                                                    );

                                                const reassessmentNumber =
                                                    Number(
                                                        question.response
                                                    );

                                                if (
                                                    Number.isFinite(
                                                        baselineNumber
                                                    ) &&
                                                    Number.isFinite(
                                                        reassessmentNumber
                                                    )
                                                ) {
                                                    const rawChangeFromBaseline =
                                                        reassessmentNumber -
                                                        baselineNumber;

                                                    const baselineChangeLabel =
                                                        document.createElement(
                                                            "p"
                                                        );

                                                    baselineChangeLabel.className =
                                                        "assessment-template-meta";

                                                    baselineChangeLabel.textContent =
                                                        "Change From Baseline";

                                                    questionSection.appendChild(
                                                        baselineChangeLabel
                                                    );

                                                    const baselineChangeValue =
                                                        document.createElement(
                                                            "p"
                                                        );

                                                    baselineChangeValue.className =
                                                        "assessment-template-description";

                                                    baselineChangeValue.textContent =
                                                        rawChangeFromBaseline > 0
                                                            ? `+${rawChangeFromBaseline}`
                                                            : String(
                                                                rawChangeFromBaseline
                                                            );

                                                    questionSection.appendChild(
                                                        baselineChangeValue
                                                    );

                                                    if (baselineNumber !== 0) {
                                                        const percentChangeFromBaseline =
                                                            (
                                                                (
                                                                    rawChangeFromBaseline /
                                                                    baselineNumber
                                                                ) *
                                                                100
                                                            ).toFixed(1);

                                                        const baselinePercentLabel =
                                                            document.createElement(
                                                                "p"
                                                            );

                                                        baselinePercentLabel.className =
                                                            "assessment-template-meta";

                                                        baselinePercentLabel.textContent =
                                                            "Percent Change From Baseline";

                                                        questionSection.appendChild(
                                                            baselinePercentLabel
                                                        );

                                                        const baselinePercentValue =
                                                            document.createElement(
                                                                "p"
                                                            );

                                                        baselinePercentValue.className =
                                                            "assessment-template-description";

                                                        baselinePercentValue.textContent =
                                                            Number(
                                                                percentChangeFromBaseline
                                                            ) > 0
                                                                ? `+${percentChangeFromBaseline}%`
                                                                : `${percentChangeFromBaseline}%`;

                                                        questionSection.appendChild(
                                                            baselinePercentValue
                                                        );
                                                    }

                                                    if (
                                                        hasPreviousReassessment &&
                                                        parentQuestion
                                                    ) {
                                                        const previousNumber =
                                                            Number(
                                                                parentQuestion.response
                                                            );

                                                        if (
                                                            Number.isFinite(
                                                                previousNumber
                                                            )
                                                        ) {
                                                            const rawChangeFromPrevious =
                                                                reassessmentNumber -
                                                                previousNumber;

                                                            const previousChangeLabel =
                                                                document.createElement(
                                                                    "p"
                                                                );

                                                            previousChangeLabel.className =
                                                                "assessment-template-meta";

                                                            previousChangeLabel.textContent =
                                                                "Change From Previous Reassessment";

                                                            questionSection.appendChild(
                                                                previousChangeLabel
                                                            );

                                                            const previousChangeValue =
                                                                document.createElement(
                                                                    "p"
                                                                );

                                                            previousChangeValue.className =
                                                                "assessment-template-description";

                                                            previousChangeValue.textContent =
                                                                rawChangeFromPrevious > 0
                                                                    ? `+${rawChangeFromPrevious}`
                                                                    : String(
                                                                        rawChangeFromPrevious
                                                                    );

                                                            questionSection.appendChild(
                                                                previousChangeValue
                                                            );

                                                            if (previousNumber !== 0) {
                                                                const percentChangeFromPrevious =
                                                                    (
                                                                        (
                                                                            rawChangeFromPrevious /
                                                                            previousNumber
                                                                        ) *
                                                                        100
                                                                    ).toFixed(1);

                                                                const previousPercentLabel =
                                                                    document.createElement(
                                                                        "p"
                                                                    );

                                                                previousPercentLabel.className =
                                                                    "assessment-template-meta";

                                                                previousPercentLabel.textContent =
                                                                    "Percent Change From Previous";

                                                                questionSection.appendChild(
                                                                    previousPercentLabel
                                                                );

                                                                const previousPercentValue =
                                                                    document.createElement(
                                                                        "p"
                                                                    );

                                                                previousPercentValue.className =
                                                                    "assessment-template-description";

                                                                previousPercentValue.textContent =
                                                                    Number(
                                                                        percentChangeFromPrevious
                                                                    ) > 0
                                                                        ? `+${percentChangeFromPrevious}%`
                                                                        : `${percentChangeFromPrevious}%`;

                                                                questionSection.appendChild(
                                                                    previousPercentValue
                                                                );
                                                            }
                                                        }
                                                    }
                                                }
                                            }

                                        } else {
                                            const responseLabel =
                                                document.createElement(
                                                    "p"
                                                );

                                            responseLabel.className =
                                                "assessment-template-meta";

                                            responseLabel.textContent =
                                                "Response";

                                            questionSection.appendChild(
                                                responseLabel
                                            );

                                            const response =
                                                document.createElement(
                                                    "p"
                                                );

                                            response.className =
                                                "assessment-template-description";

                                            response.textContent =
                                                question.response ||
                                                "No response recorded.";

                                            questionSection.appendChild(
                                                response
                                            );
                                        }
                                        // Organize saved comparison results into a compact grid.
                                        // Existing response and calculation elements are reused.

                                        if (isReassessment) {

                                            const comparisonGrid =
                                                document.createElement("div");

                                            comparisonGrid.className =
                                                "assessment-comparison-grid";

                                            const comparisonLabels =
                                                Array.from(
                                                    questionSection.children
                                                ).filter(
                                                    (element) =>
                                                        element.matches(
                                                            "p.assessment-template-meta"
                                                        )
                                                );

                                            comparisonLabels.forEach(
                                                (label) => {

                                                    const value =
                                                        label.nextElementSibling;

                                                    if (
                                                        !value ||
                                                        !value.matches(
                                                            "p.assessment-template-description"
                                                        )
                                                    ) {
                                                        return;
                                                    }

                                                    label.classList.add(
                                                        "assessment-comparison-label"
                                                    );

                                                    value.classList.add(
                                                        "assessment-comparison-value"
                                                    );

                                                    comparisonGrid.appendChild(
                                                        label
                                                    );

                                                    comparisonGrid.appendChild(
                                                        value
                                                    );
                                                }
                                            );

                                            if (
                                                comparisonGrid.children.length > 0
                                            ) {
                                                questionSection.appendChild(
                                                    comparisonGrid
                                                );
                                            }
                                        }
                                        assessmentView.appendChild(
                                            questionSection
                                        );
                                    }
                                );

                                const actions =
                                    document.createElement(
                                        "div"
                                    );

                                actions.className =
                                    "client-assessments-actions";

                                const backButton =
                                    document.createElement(
                                        "button"
                                    );

                                backButton.type =
                                    "button";

                                backButton.className =
                                    "secondary-btn";

                                backButton.textContent =
                                    "← Back to Assessments";

                                backButton.addEventListener(
                                    "click",
                                    () => {
                                        const workspace =
                                            document.getElementById(
                                                "workspace"
                                            );

                                        workspace.innerHTML =
                                            getClientAssessmentsPage(
                                                client
                                            );

                                        initializeClientAssessmentsPage(
                                            client
                                        );
                                    }
                                );

                                actions.appendChild(
                                    backButton
                                );

                                assessmentView.appendChild(
                                    actions
                                );

                                assessmentsList.appendChild(
                                    assessmentView
                                );
                            }
                        );

                        actions.appendChild(
                            viewButton
                        );
                        // Batch 16A — Assessment Report Preview

                        const reportButton =
                            document.createElement("button");

                        reportButton.type = "button";

                        reportButton.className =
                            "secondary-btn";

                        reportButton.textContent =
                            "View Report";

                        reportButton.addEventListener(
                            "click",
                            () => {

                                // Close the progress chart.

                                assessmentProgressPanel.hidden = true;

                                showProgressButton.textContent =
                                    "View Progress Chart";

                                // Create the report screen.

                                assessmentsList.innerHTML = "";

                                const report =
                                    document.createElement("div");

                                report.className =
                                    "client-assessment-form assessment-report";

                                // Report heading.

                                const heading =
                                    document.createElement("h2");

                                heading.textContent =
                                    "Client Assessment Report";

                                report.appendChild(heading);

                                const brand =
                                    document.createElement("p");

                                brand.textContent =
                                    "BusyBodyz Energy & Performance Solutions";

                                brand.className =
                                    "assessment-template-meta";

                                report.appendChild(brand);

                                // Client identification.

                                const clientName =
                                    document.createElement("h3");

                                clientName.textContent =
                                    `${client.firstName || ""} ${client.lastName || ""}`.trim();

                                report.appendChild(clientName);

                                // Assessment information.

                                const assessmentHeading =
                                    document.createElement("h3");

                                assessmentHeading.textContent =
                                    assessment.templateName ||
                                    "Assessment";

                                report.appendChild(
                                    assessmentHeading
                                );

                                const assessmentDate =
                                    document.createElement("p");

                                assessmentDate.className =
                                    "assessment-template-meta";

                                assessmentDate.textContent =
                                    assessment.createdAt
                                        ? `Completed: ${new Date(
                                            assessment.createdAt
                                        ).toLocaleString()}`
                                        : "Completion date unavailable";

                                report.appendChild(
                                    assessmentDate
                                );

                                const assessmentType =
                                    document.createElement("p");

                                assessmentType.className =
                                    "assessment-template-meta";

                                assessmentType.textContent =
                                    typeLabel;

                                report.appendChild(
                                    assessmentType
                                );

                                // Assessment instructions.

                                if (assessment.protocol) {

                                    const protocolHeading =
                                        document.createElement("h4");

                                    protocolHeading.textContent =
                                        "Assessment Protocol / Instructions";

                                    report.appendChild(
                                        protocolHeading
                                    );

                                    const protocol =
                                        document.createElement("p");

                                    protocol.textContent =
                                        assessment.protocol;

                                    report.appendChild(
                                        protocol
                                    );
                                }

                                // Recorded assessment results.

                                const resultsHeading =
                                    document.createElement("h3");

                                resultsHeading.textContent =
                                    "Assessment Results";

                                report.appendChild(
                                    resultsHeading
                                );


                                const reportTable =
                                    document.createElement("table");

                                reportTable.className =
                                    "assessment-progress-results-table";

                                const isReportReassessment =
                                    assessment.assessmentType ===
                                    "Reassessment";

                                // Find the original baseline assessment.

                                const reportBaselineId =
                                    assessment.baselineAssessmentId ||
                                    assessment.parentAssessmentId ||
                                    "";

                                const reportBaseline =
                                    isReportReassessment
                                        ? assessments.find(
                                            (item) =>
                                                item.id === reportBaselineId
                                        )
                                        : null;

                                // Find the assessment immediately preceding
                                // the current reassessment.

                                const reportParent =
                                    isReportReassessment
                                        ? assessments.find(
                                            (item) =>
                                                item.id ===
                                                assessment.parentAssessmentId
                                        )
                                        : null;

                                const hasReportPrevious =
                                    Boolean(
                                        reportParent &&
                                        reportBaseline &&
                                        reportParent.id !==
                                        reportBaseline.id
                                    );

                                // Prepare the saved questions.

                                const reportQuestions =
                                    Array.isArray(assessment.questions)
                                        ? assessment.questions
                                        : [];

                                const baselineQuestions =
                                    Array.isArray(reportBaseline?.questions)
                                        ? reportBaseline.questions
                                        : [];

                                const previousQuestions =
                                    Array.isArray(reportParent?.questions)
                                        ? reportParent.questions
                                        : [];

                                // Create the table headings.

                                const tableHead =
                                    document.createElement("thead");

                                const headingRow =
                                    document.createElement("tr");

                                const headings =
                                    isReportReassessment
                                        ? [
                                            "Question",
                                            "Baseline",
                                            ...(hasReportPrevious
                                                ? ["Previous"]
                                                : []),
                                            "Current",
                                            "Change from Baseline",
                                            ...(hasReportPrevious
                                                ? ["Change from Previous"]
                                                : [])
                                        ]
                                        : [
                                            "Question",
                                            "Recorded Response"
                                        ];

                                headings.forEach((headingText) => {

                                    const cell =
                                        document.createElement("th");

                                    cell.textContent =
                                        headingText;

                                    headingRow.appendChild(cell);
                                });

                                tableHead.appendChild(
                                    headingRow
                                );

                                reportTable.appendChild(
                                    tableHead
                                );

                                // Create the results table body.

                                const tableBody =
                                    document.createElement("tbody");

                                // Helper for adding table cells.

                                const addReportCell =
                                    (row, value) => {

                                        const cell =
                                            document.createElement("td");

                                        cell.textContent =
                                            String(value ?? "");

                                        row.appendChild(cell);
                                    };

                                // Helper for displaying recorded responses.

                                const displayReportResponse =
                                    (question) => {

                                        const response =
                                            String(
                                                question?.response ?? ""
                                            ).trim();

                                        return response ||
                                            "Not recorded";
                                    };

                                // Helper for calculating numeric changes.
                                // Blank responses are never treated as zero.

                                const calculateReportChange =
                                    (originalQuestion, currentQuestion) => {

                                        if (
                                            !originalQuestion ||
                                            !currentQuestion ||
                                            currentQuestion.responseType !==
                                            "number"
                                        ) {
                                            return "—";
                                        }

                                        const originalText =
                                            String(
                                                originalQuestion.response ?? ""
                                            ).trim();

                                        const currentText =
                                            String(
                                                currentQuestion.response ?? ""
                                            ).trim();

                                        if (
                                            originalText === "" ||
                                            currentText === ""
                                        ) {
                                            return "—";
                                        }

                                        const originalValue =
                                            Number(originalText);

                                        const currentValue =
                                            Number(currentText);

                                        if (
                                            !Number.isFinite(originalValue) ||
                                            !Number.isFinite(currentValue)
                                        ) {
                                            return "—";
                                        }

                                        const change =
                                            currentValue - originalValue;

                                        const changeText =
                                            change > 0
                                                ? `+${change}`
                                                : String(change);

                                        // A percentage change cannot be calculated
                                        // when the original value is zero.

                                        if (originalValue === 0) {
                                            return changeText;
                                        }

                                        const percentChange =
                                            (
                                                change /
                                                originalValue *
                                                100
                                            ).toFixed(1);

                                        const percentText =
                                            Number(percentChange) > 0
                                                ? `+${percentChange}%`
                                                : `${percentChange}%`;

                                        return `${changeText} (${percentText})`;
                                    };

                                // Add one row per saved question.

                                reportQuestions.forEach(
                                    (question, index) => {

                                        const row =
                                            document.createElement("tr");

                                        addReportCell(
                                            row,
                                            `${index + 1}. ${question.text || "Question"}`
                                        );

                                        // Initial assessments display
                                        // the recorded response only.

                                        if (!isReportReassessment) {

                                            addReportCell(
                                                row,
                                                displayReportResponse(question)
                                            );

                                            tableBody.appendChild(row);

                                            return;
                                        }

                                        // Match the current question to the
                                        // corresponding baseline question.

                                        const baselineQuestion =
                                            baselineQuestions.find(
                                                (item) =>
                                                    item.id === question.id
                                            ) ||
                                            baselineQuestions[index] ||
                                            null;

                                        // Match the previous reassessment question.

                                        const previousQuestion =
                                            previousQuestions.find(
                                                (item) =>
                                                    item.id === question.id
                                            ) ||
                                            previousQuestions[index] ||
                                            null;

                                        // Baseline response.

                                        addReportCell(
                                            row,
                                            displayReportResponse(
                                                baselineQuestion
                                            )
                                        );

                                        // Previous reassessment response,
                                        // when a previous reassessment exists.

                                        if (hasReportPrevious) {

                                            addReportCell(
                                                row,
                                                displayReportResponse(
                                                    previousQuestion
                                                )
                                            );
                                        }

                                        // Current reassessment response.

                                        addReportCell(
                                            row,
                                            displayReportResponse(question)
                                        );

                                        // Numeric change from baseline.

                                        addReportCell(
                                            row,
                                            calculateReportChange(
                                                baselineQuestion,
                                                question
                                            )
                                        );

                                        // Numeric change from previous reassessment.

                                        if (hasReportPrevious) {

                                            addReportCell(
                                                row,
                                                calculateReportChange(
                                                    previousQuestion,
                                                    question
                                                )
                                            );
                                        }

                                        tableBody.appendChild(row);
                                    }
                                );

                                reportTable.appendChild(
                                    tableBody
                                );

                                // Display the completed comparison table.

                                report.appendChild(
                                    reportTable
                                );

                                // Return to assessment history.

                                const backButton =
                                    document.createElement("button");

                                backButton.type =
                                    "button";

                                backButton.className =
                                    "secondary-btn";

                                backButton.textContent =
                                    "← Back to Assessments";

                                backButton.style.marginTop =
                                    "24px";

                                backButton.addEventListener(
                                    "click",
                                    () => {

                                        const workspace =
                                            document.getElementById(
                                                "workspace"
                                            );

                                        workspace.innerHTML =
                                            getClientAssessmentsPage(
                                                client
                                            );

                                        initializeClientAssessmentsPage(
                                            client
                                        );
                                    }
                                );

                                report.appendChild(
                                    backButton
                                );

                                assessmentsList.appendChild(
                                    report
                                );

                                report.scrollIntoView({
                                    block: "start"
                                });
                            }
                        );

                        // Add report button beside View Assessment.

                        actions.appendChild(
                            reportButton
                        );

                        /* Batch 16C.1 — Complete Assessment Progress Report */

                        const completeReportButton =
                            document.createElement("button");

                        completeReportButton.type = "button";

                        completeReportButton.className =
                            "secondary-btn";

                        completeReportButton.textContent =
                            "View Complete Progress Report";

                        completeReportButton.addEventListener(
                            "click",
                            () => {

                                // Close the progress chart.

                                assessmentProgressPanel.hidden = true;

                                showProgressButton.textContent =
                                    "View Progress Chart";

                                // Identify the original assessment.

                                const getBaselineId = (record) => {

                                    if (
                                        record.assessmentType !==
                                        "Reassessment"
                                    ) {
                                        return record.id;
                                    }

                                    if (record.baselineAssessmentId) {
                                        return record.baselineAssessmentId;
                                    }

                                    let current = record;

                                    const visited = new Set();

                                    while (
                                        current?.parentAssessmentId &&
                                        !visited.has(current.id)
                                    ) {
                                        visited.add(current.id);

                                        const parent =
                                            assessments.find(
                                                (item) =>
                                                    item.id ===
                                                    current.parentAssessmentId
                                            );

                                        if (!parent) {
                                            break;
                                        }

                                        current = parent;
                                    }

                                    return current.id;
                                };

                                const baselineId =
                                    getBaselineId(assessment);

                                // Collect only records belonging
                                // to this assessment history.

                                const history =
                                    assessments.filter(
                                        (record) =>
                                            getBaselineId(record) ===
                                            baselineId &&
                                            record.templateId ===
                                            assessment.templateId
                                    );

                                history.sort(
                                    (a, b) =>
                                        Date.parse(a.createdAt || "") -
                                        Date.parse(b.createdAt || "")
                                );

                                const baseline =
                                    history.find(
                                        (record) =>
                                            record.id === baselineId
                                    );

                                // Create report screen.

                                assessmentsList.innerHTML = "";

                                const report =
                                    document.createElement("div");

                                report.className =
                                    "client-assessment-form assessment-report";

                                const addText =
                                    (tag, content, className = "") => {

                                        const element =
                                            document.createElement(tag);

                                        element.textContent = content;

                                        if (className) {
                                            element.className = className;
                                        }

                                        report.appendChild(element);

                                        return element;
                                    };

                                addText(
                                    "h2",
                                    "Complete Assessment Progress Report"
                                );

                                addText(
                                    "p",
                                    "BusyBodyz Energy & Performance Solutions",
                                    "assessment-template-meta"
                                );

                                addText(
                                    "h3",
                                    `${client.firstName || ""} ${client.lastName || ""}`.trim()
                                );

                                addText(
                                    "h3",
                                    assessment.templateName ||
                                    "Assessment"
                                );

                                addText(
                                    "p",
                                    `${history.length} assessment records`,
                                    "assessment-template-meta"
                                );

                                // Display assessment history dates.

                                history.forEach(
                                    (record, index) => {

                                        const label =
                                            index === 0
                                                ? "Initial Assessment"
                                                : `Reassessment #${index}`;

                                        const date =
                                            record.createdAt
                                                ? new Date(
                                                    record.createdAt
                                                ).toLocaleString()
                                                : "Date unavailable";

                                        addText(
                                            "p",
                                            `${label} — ${date}`,
                                            "assessment-template-meta"
                                        );
                                    }
                                );

                                addText(
                                    "h3",
                                    "Complete Assessment Results"
                                );

                                // Create a scrollable table.

                                const tableContainer =
                                    document.createElement("div");

                                tableContainer.style.overflowX =
                                    "auto";

                                tableContainer.style.width =
                                    "100%";

                                const table =
                                    document.createElement("table");

                                table.className =
                                    "assessment-progress-results-table";

                                table.style.minWidth =
                                    `${Math.max(650, history.length * 145 + 220)}px`;

                                const thead =
                                    document.createElement("thead");

                                const headingRow =
                                    document.createElement("tr");

                                const addCell =
                                    (row, tag, value) => {

                                        const cell =
                                            document.createElement(tag);

                                        cell.textContent =
                                            String(value ?? "");

                                        row.appendChild(cell);

                                        return cell;
                                    };

                                addCell(
                                    headingRow,
                                    "th",
                                    "Assessment Question"
                                );

                                history.forEach(
                                    (record, index) => {

                                        const heading =
                                            index === 0
                                                ? "Initial"
                                                : `Reassessment #${index}`;

                                        addCell(
                                            headingRow,
                                            "th",
                                            heading
                                        );
                                    }
                                );

                                thead.appendChild(
                                    headingRow
                                );

                                table.appendChild(
                                    thead
                                );

                                // Use the baseline questions as
                                // the reference for comparison.

                                const baselineQuestions =
                                    Array.isArray(baseline?.questions)
                                        ? baseline.questions
                                        : [];

                                const tbody =
                                    document.createElement("tbody");

                                baselineQuestions.forEach(
                                    (question, index) => {

                                        const row =
                                            document.createElement("tr");

                                        addCell(
                                            row,
                                            "td",
                                            `${index + 1}. ${question.text || "Question"}`
                                        );

                                        history.forEach(
                                            (record) => {

                                                const questions =
                                                    Array.isArray(record.questions)
                                                        ? record.questions
                                                        : [];

                                                const matchingQuestion =
                                                    questions.find(
                                                        (item) =>
                                                            item.id ===
                                                            question.id
                                                    ) ||
                                                    questions[index] ||
                                                    null;

                                                const response =
                                                    String(
                                                        matchingQuestion?.response ??
                                                        ""
                                                    ).trim();

                                                addCell(
                                                    row,
                                                    "td",
                                                    response || "—"
                                                );
                                            }
                                        );

                                        tbody.appendChild(
                                            row
                                        );
                                    }
                                );

                                table.appendChild(
                                    tbody
                                );

                                tableContainer.appendChild(
                                    table
                                );

                                report.appendChild(
                                    tableContainer
                                );
                                // Batch 16C.2 — Numeric progress from baseline.

                                const numericBaselineQuestions =
                                    baselineQuestions.filter(
                                        (question) =>
                                            question.responseType ===
                                            "number"
                                    );

                                if (numericBaselineQuestions.length > 0) {

                                    addText(
                                        "h3",
                                        "Numeric Change From Baseline"
                                    );

                                    const changeTableContainer =
                                        document.createElement("div");

                                    changeTableContainer.style.overflowX =
                                        "auto";

                                    changeTableContainer.style.width =
                                        "100%";

                                    const changeTable =
                                        document.createElement("table");

                                    changeTable.className =
                                        "assessment-progress-results-table";

                                    changeTable.style.minWidth =
                                        `${Math.max(
                                            650,
                                            history.length * 165 + 220
                                        )}px`;

                                    const changeTableHead =
                                        document.createElement("thead");

                                    const changeHeadingRow =
                                        document.createElement("tr");

                                    addCell(
                                        changeHeadingRow,
                                        "th",
                                        "Numeric Test"
                                    );

                                    history.forEach(
                                        (record, index) => {

                                            const heading =
                                                index === 0
                                                    ? "Initial"
                                                    : `Reassessment #${index}`;

                                            addCell(
                                                changeHeadingRow,
                                                "th",
                                                heading
                                            );
                                        }
                                    );

                                    changeTableHead.appendChild(
                                        changeHeadingRow
                                    );

                                    changeTable.appendChild(
                                        changeTableHead
                                    );

                                    const changeTableBody =
                                        document.createElement("tbody");

                                    const calculateChangeFromBaseline =
                                        (
                                            baselineQuestion,
                                            comparisonQuestion
                                        ) => {

                                            if (
                                                !baselineQuestion ||
                                                !comparisonQuestion
                                            ) {
                                                return "—";
                                            }

                                            const baselineText =
                                                String(
                                                    baselineQuestion.response ??
                                                    ""
                                                ).trim();

                                            const comparisonText =
                                                String(
                                                    comparisonQuestion.response ??
                                                    ""
                                                ).trim();

                                            if (
                                                baselineText === "" ||
                                                comparisonText === ""
                                            ) {
                                                return "—";
                                            }

                                            const baselineValue =
                                                Number(baselineText);

                                            const comparisonValue =
                                                Number(comparisonText);

                                            if (
                                                !Number.isFinite(
                                                    baselineValue
                                                ) ||
                                                !Number.isFinite(
                                                    comparisonValue
                                                )
                                            ) {
                                                return "—";
                                            }

                                            const rawChange =
                                                comparisonValue -
                                                baselineValue;

                                            const rawChangeText =
                                                rawChange > 0
                                                    ? `+${rawChange}`
                                                    : String(rawChange);

                                            if (baselineValue === 0) {
                                                return rawChangeText;
                                            }

                                            const percentChange =
                                                (
                                                    rawChange /
                                                    baselineValue *
                                                    100
                                                ).toFixed(1);

                                            const percentText =
                                                Number(percentChange) > 0
                                                    ? `+${percentChange}%`
                                                    : `${percentChange}%`;

                                            return `${rawChangeText} (${percentText})`;
                                        };

                                    numericBaselineQuestions.forEach(
                                        (baselineQuestion) => {

                                            const row =
                                                document.createElement("tr");

                                            addCell(
                                                row,
                                                "td",
                                                baselineQuestion.text ||
                                                "Numeric question"
                                            );

                                            history.forEach(
                                                (record, historyIndex) => {

                                                    if (historyIndex === 0) {

                                                        addCell(
                                                            row,
                                                            "td",
                                                            "—"
                                                        );

                                                        return;
                                                    }

                                                    const questions =
                                                        Array.isArray(
                                                            record.questions
                                                        )
                                                            ? record.questions
                                                            : [];

                                                    const baselineIndex =
                                                        baselineQuestions.findIndex(
                                                            (question) =>
                                                                question.id ===
                                                                baselineQuestion.id
                                                        );

                                                    const comparisonQuestion =
                                                        questions.find(
                                                            (question) =>
                                                                question.id ===
                                                                baselineQuestion.id
                                                        ) ||
                                                        questions[
                                                        baselineIndex
                                                        ] ||
                                                        null;

                                                    addCell(
                                                        row,
                                                        "td",
                                                        calculateChangeFromBaseline(
                                                            baselineQuestion,
                                                            comparisonQuestion
                                                        )
                                                    );
                                                }
                                            );

                                            changeTableBody.appendChild(
                                                row
                                            );
                                        }
                                    );

                                    changeTable.appendChild(
                                        changeTableBody
                                    );

                                    changeTableContainer.appendChild(
                                        changeTable
                                    );

                                    report.appendChild(
                                        changeTableContainer
                                    );
                                }
                                // Batch 16C.3 — Numeric change from previous assessment.

                                if (
                                    numericBaselineQuestions.length > 0 &&
                                    history.length > 1
                                ) {

                                    addText(
                                        "h3",
                                        "Numeric Change From Previous Assessment"
                                    );

                                    const previousChangeContainer =
                                        document.createElement("div");

                                    previousChangeContainer.style.overflowX =
                                        "auto";

                                    previousChangeContainer.style.width =
                                        "100%";

                                    const previousChangeTable =
                                        document.createElement("table");

                                    previousChangeTable.className =
                                        "assessment-progress-results-table";

                                    previousChangeTable.style.minWidth =
                                        `${Math.max(
                                            650,
                                            history.length * 165 + 220
                                        )}px`;

                                    const previousChangeHead =
                                        document.createElement("thead");

                                    const previousChangeHeadingRow =
                                        document.createElement("tr");

                                    addCell(
                                        previousChangeHeadingRow,
                                        "th",
                                        "Numeric Test"
                                    );

                                    history.forEach(
                                        (record, index) => {

                                            const heading =
                                                index === 0
                                                    ? "Initial"
                                                    : `Reassessment #${index}`;

                                            addCell(
                                                previousChangeHeadingRow,
                                                "th",
                                                heading
                                            );
                                        }
                                    );

                                    previousChangeHead.appendChild(
                                        previousChangeHeadingRow
                                    );

                                    previousChangeTable.appendChild(
                                        previousChangeHead
                                    );

                                    const previousChangeBody =
                                        document.createElement("tbody");

                                    const calculatePreviousChange =
                                        (
                                            previousQuestion,
                                            currentQuestion
                                        ) => {

                                            if (
                                                !previousQuestion ||
                                                !currentQuestion
                                            ) {
                                                return "—";
                                            }

                                            const previousText =
                                                String(
                                                    previousQuestion.response ??
                                                    ""
                                                ).trim();

                                            const currentText =
                                                String(
                                                    currentQuestion.response ??
                                                    ""
                                                ).trim();

                                            if (
                                                previousText === "" ||
                                                currentText === ""
                                            ) {
                                                return "—";
                                            }

                                            const previousValue =
                                                Number(previousText);

                                            const currentValue =
                                                Number(currentText);

                                            if (
                                                !Number.isFinite(
                                                    previousValue
                                                ) ||
                                                !Number.isFinite(
                                                    currentValue
                                                )
                                            ) {
                                                return "—";
                                            }

                                            const rawChange =
                                                currentValue -
                                                previousValue;

                                            const rawText =
                                                rawChange > 0
                                                    ? `+${rawChange}`
                                                    : String(rawChange);

                                            if (previousValue === 0) {
                                                return rawText;
                                            }

                                            const percentChange =
                                                (
                                                    rawChange /
                                                    previousValue *
                                                    100
                                                ).toFixed(1);

                                            const percentText =
                                                Number(percentChange) > 0
                                                    ? `+${percentChange}%`
                                                    : `${percentChange}%`;

                                            return `${rawText} (${percentText})`;
                                        };

                                    numericBaselineQuestions.forEach(
                                        (baselineQuestion) => {

                                            const row =
                                                document.createElement("tr");

                                            addCell(
                                                row,
                                                "td",
                                                baselineQuestion.text ||
                                                "Numeric question"
                                            );

                                            history.forEach(
                                                (record, historyIndex) => {

                                                    if (historyIndex === 0) {

                                                        addCell(
                                                            row,
                                                            "td",
                                                            "—"
                                                        );

                                                        return;
                                                    }

                                                    const previousRecord =
                                                        history[
                                                        historyIndex - 1
                                                        ];

                                                    const currentQuestions =
                                                        Array.isArray(
                                                            record.questions
                                                        )
                                                            ? record.questions
                                                            : [];

                                                    const previousQuestions =
                                                        Array.isArray(
                                                            previousRecord.questions
                                                        )
                                                            ? previousRecord.questions
                                                            : [];

                                                    const baselineIndex =
                                                        baselineQuestions.findIndex(
                                                            (question) =>
                                                                question.id ===
                                                                baselineQuestion.id
                                                        );

                                                    const currentQuestion =
                                                        currentQuestions.find(
                                                            (question) =>
                                                                question.id ===
                                                                baselineQuestion.id
                                                        ) ||
                                                        currentQuestions[
                                                        baselineIndex
                                                        ] ||
                                                        null;

                                                    const previousQuestion =
                                                        previousQuestions.find(
                                                            (question) =>
                                                                question.id ===
                                                                baselineQuestion.id
                                                        ) ||
                                                        previousQuestions[
                                                        baselineIndex
                                                        ] ||
                                                        null;

                                                    addCell(
                                                        row,
                                                        "td",
                                                        calculatePreviousChange(
                                                            previousQuestion,
                                                            currentQuestion
                                                        )
                                                    );
                                                }
                                            );

                                            previousChangeBody.appendChild(
                                                row
                                            );
                                        }
                                    );

                                    previousChangeTable.appendChild(
                                        previousChangeBody
                                    );

                                    previousChangeContainer.appendChild(
                                        previousChangeTable
                                    );

                                    report.appendChild(
                                        previousChangeContainer
                                    );
                                }
                                // Batch 16D.1 — Print complete assessment report.

                                const printButton =
                                    document.createElement("button");

                                printButton.type =
                                    "button";

                                printButton.className =
                                    "primary-btn";

                                printButton.textContent =
                                    "Print Report";

                                printButton.style.marginTop =
                                    "24px";

                                printButton.style.marginRight =
                                    "12px";

                                printButton.addEventListener(
                                    "click",
                                    () => {
                                        window.print();
                                    }
                                );

                                report.appendChild(
                                    printButton
                                );
                                // Batch 16D.2 — Direct PDF export.

                                const exportPdfButton =
                                    document.createElement("button");

                                exportPdfButton.type =
                                    "button";

                                exportPdfButton.className =
                                    "secondary-btn";

                                exportPdfButton.textContent =
                                    "Export PDF";

                                exportPdfButton.style.marginTop =
                                    "24px";

                                exportPdfButton.style.marginRight =
                                    "12px";

                                exportPdfButton.addEventListener(
                                    "click",
                                    async () => {

                                        const clientName =
                                            `${client.firstName || ""} ${client.lastName || ""}`
                                                .trim();

                                        const assessmentName =
                                            assessment.templateName ||
                                            "Assessment";

                                        const fileName =
                                            `${clientName} - ${assessmentName} - Progress Report.pdf`;

                                        exportPdfButton.disabled =
                                            true;

                                        exportPdfButton.textContent =
                                            "Exporting...";

                                        try {

                                            const result =
                                                await window.busyBodyz
                                                    .exportAssessmentReportPdf({
                                                        clientName,
                                                        fileName,
                                                        reportHtml: report.outerHTML
                                                    });
                                            if (result?.canceled) {

                                                exportPdfButton.disabled =
                                                    false;

                                                exportPdfButton.textContent =
                                                    "Export PDF";

                                                return;
                                            }

                                            if (
                                                !result ||
                                                !result.success
                                            ) {

                                                alert(
                                                    result?.error ||
                                                    "Unable to export the PDF."
                                                );

                                                exportPdfButton.disabled =
                                                    false;

                                                exportPdfButton.textContent =
                                                    "Export PDF";

                                                return;
                                            }

                                            alert(
                                                `PDF saved successfully:\n\n${result.filePath}`
                                            );

                                        } catch (error) {

                                            console.error(
                                                "Unable to export PDF:",
                                                error
                                            );

                                            alert(
                                                "An unexpected error occurred while exporting the PDF."
                                            );

                                        } finally {

                                            exportPdfButton.disabled =
                                                false;

                                            exportPdfButton.textContent =
                                                "Export PDF";
                                        }
                                    }
                                );

                                report.appendChild(
                                    exportPdfButton
                                );
                                // Return to assessment history.

                                const backButton =
                                    document.createElement("button");

                                backButton.type = "button";

                                backButton.className =
                                    "secondary-btn";

                                backButton.textContent =
                                    "← Back to Assessments";

                                backButton.style.marginTop =
                                    "24px";

                                backButton.addEventListener(
                                    "click",
                                    () => {

                                        const workspace =
                                            document.getElementById(
                                                "workspace"
                                            );

                                        workspace.innerHTML =
                                            getClientAssessmentsPage(
                                                client
                                            );

                                        initializeClientAssessmentsPage(
                                            client
                                        );
                                    }
                                );

                                report.appendChild(
                                    backButton
                                );

                                assessmentsList.appendChild(
                                    report
                                );

                                report.scrollIntoView({
                                    block: "start"
                                });
                            }
                        );

                        // Add the new button to the assessment card.

                        actions.appendChild(
                            completeReportButton
                        );
                        const reassessButton =
                            document.createElement(
                                "button"
                            );

                        reassessButton.type =
                            "button";

                        reassessButton.className =
                            "primary-btn";

                        reassessButton.textContent =
                            "Reassess";

                        reassessButton.addEventListener(
                            "click",
                            () => {
                                assessmentsList.innerHTML =
                                    "";

                                const reassessmentForm =
                                    document.createElement(
                                        "div"
                                    );

                                reassessmentForm.className =
                                    "client-assessment-form";

                                const title =
                                    document.createElement(
                                        "h3"
                                    );

                                title.textContent =
                                    `Reassessment — ${assessment.templateName ||
                                    "Assessment"
                                    }`;

                                reassessmentForm.appendChild(
                                    title
                                );

                                const meta =
                                    document.createElement(
                                        "p"
                                    );

                                meta.className =
                                    "assessment-template-meta";

                                meta.textContent =
                                    `${assessment.category ||
                                    "Uncategorized"
                                    } • Based on Version ${assessment.templateVersion ||
                                    "1.0"
                                    }`;

                                reassessmentForm.appendChild(
                                    meta
                                );

                                if (
                                    assessment.protocol
                                ) {
                                    const protocolSection =
                                        document.createElement(
                                            "div"
                                        );

                                    protocolSection.className =
                                        "assessment-template-protocol-preview";

                                    const protocolHeading =
                                        document.createElement(
                                            "strong"
                                        );

                                    protocolHeading.textContent =
                                        "Assessment Protocol / Instructions";

                                    const protocolText =
                                        document.createElement(
                                            "p"
                                        );

                                    protocolText.className =
                                        "assessment-template-description";

                                    protocolText.textContent =
                                        assessment.protocol;

                                    protocolSection.appendChild(
                                        protocolHeading
                                    );

                                    protocolSection.appendChild(
                                        protocolText
                                    );

                                    reassessmentForm.appendChild(
                                        protocolSection
                                    );
                                }

                                const savedQuestions =
                                    Array.isArray(
                                        assessment.questions
                                    )
                                        ? assessment.questions
                                        : [];

                                savedQuestions.forEach(
                                    (
                                        question,
                                        index
                                    ) => {
                                        const questionSection =
                                            document.createElement(
                                                "div"
                                            );

                                        questionSection.className =
                                            "client-assessment-question";

                                        const questionLabel =
                                            document.createElement(
                                                "label"
                                            );

                                        questionLabel.textContent =
                                            `Question ${index + 1
                                            }: ${question.text ||
                                            ""
                                            }`;

                                        questionSection.appendChild(
                                            questionLabel
                                        );

                                        if (
                                            question.instructions
                                        ) {
                                            const instructions =
                                                document.createElement(
                                                    "p"
                                                );

                                            instructions.className =
                                                "assessment-template-description";

                                            instructions.textContent =
                                                question.instructions;

                                            questionSection.appendChild(
                                                instructions
                                            );
                                        }

                                        let responseControl =
                                            null;

                                        const responseType =
                                            question.responseType ||
                                            "text";

                                        if (
                                            responseType ===
                                            "number"
                                        ) {
                                            responseControl =
                                                document.createElement(
                                                    "input"
                                                );

                                            responseControl.type =
                                                "number";
                                        } else if (
                                            responseType ===
                                            "yes-no"
                                        ) {
                                            responseControl =
                                                document.createElement(
                                                    "select"
                                                );

                                            [
                                                ["", "Select"],
                                                ["Yes", "Yes"],
                                                ["No", "No"]
                                            ].forEach(
                                                ([
                                                    value,
                                                    label
                                                ]) => {
                                                    const option =
                                                        document.createElement(
                                                            "option"
                                                        );

                                                    option.value =
                                                        value;

                                                    option.textContent =
                                                        label;

                                                    responseControl.appendChild(
                                                        option
                                                    );
                                                }
                                            );
                                        } else if (
                                            responseType ===
                                            "multiple-choice"
                                        ) {
                                            responseControl =
                                                document.createElement(
                                                    "select"
                                                );

                                            const blankOption =
                                                document.createElement(
                                                    "option"
                                                );

                                            blankOption.value =
                                                "";

                                            blankOption.textContent =
                                                "Select";

                                            responseControl.appendChild(
                                                blankOption
                                            );

                                            const options =
                                                Array.isArray(
                                                    question.options
                                                )
                                                    ? question.options
                                                    : [];

                                            options.forEach(
                                                (
                                                    optionValue
                                                ) => {
                                                    const option =
                                                        document.createElement(
                                                            "option"
                                                        );

                                                    option.value =
                                                        optionValue;

                                                    option.textContent =
                                                        optionValue;

                                                    responseControl.appendChild(
                                                        option
                                                    );
                                                }
                                            );
                                        } else {
                                            responseControl =
                                                document.createElement(
                                                    "textarea"
                                                );

                                            responseControl.rows =
                                                3;
                                        }

                                        responseControl.className =
                                            "client-assessment-response";

                                        responseControl.dataset.questionId =
                                            question.id ||
                                            "";

                                        responseControl.dataset.responseType =
                                            responseType;

                                        if (
                                            question.required
                                        ) {
                                            responseControl.required =
                                                true;

                                            const requiredText =
                                                document.createElement(
                                                    "span"
                                                );

                                            requiredText.textContent =
                                                " Required";

                                            questionLabel.appendChild(
                                                requiredText
                                            );
                                        }

                                        questionSection.appendChild(
                                            responseControl
                                        );

                                        reassessmentForm.appendChild(
                                            questionSection
                                        );
                                    }
                                );

                                const reassessmentActions =
                                    document.createElement(
                                        "div"
                                    );

                                reassessmentActions.className =
                                    "client-assessments-actions";

                                const cancelButton =
                                    document.createElement(
                                        "button"
                                    );

                                cancelButton.type =
                                    "button";

                                cancelButton.className =
                                    "secondary-btn";

                                cancelButton.textContent =
                                    "Cancel";

                                cancelButton.addEventListener(
                                    "click",
                                    () => {
                                        const workspace =
                                            document.getElementById(
                                                "workspace"
                                            );

                                        workspace.innerHTML =
                                            getClientAssessmentsPage(
                                                client
                                            );

                                        initializeClientAssessmentsPage(
                                            client
                                        );
                                    }
                                );

                                const saveReassessmentButton =
                                    document.createElement(
                                        "button"
                                    );

                                saveReassessmentButton.type =
                                    "button";

                                saveReassessmentButton.className =
                                    "primary-btn";

                                saveReassessmentButton.textContent =
                                    "Save Reassessment";

                                saveReassessmentButton.disabled =
                                    false;

                                saveReassessmentButton.addEventListener(
                                    "click",
                                    async () => {
                                        reassessmentForm
                                            .querySelectorAll(
                                                ".assessment-template-question-validation"
                                            )
                                            .forEach((message) => {
                                                message.remove();
                                            });

                                        const responseControls =
                                            Array.from(
                                                reassessmentForm.querySelectorAll(
                                                    ".client-assessment-response"
                                                )
                                            );

                                        let hasMissingRequiredResponse =
                                            false;

                                        const reassessmentQuestions =
                                            savedQuestions.map(
                                                (
                                                    question,
                                                    index
                                                ) => {
                                                    const responseControl =
                                                        responseControls[index];

                                                    const response =
                                                        responseControl
                                                            ?.value
                                                            ?.trim() ||
                                                        "";

                                                    if (
                                                        question.required &&
                                                        !response
                                                    ) {
                                                        hasMissingRequiredResponse =
                                                            true;

                                                        const questionSection =
                                                            responseControl
                                                                ?.closest(
                                                                    ".client-assessment-question"
                                                                );

                                                        if (questionSection) {
                                                            const validationMessage =
                                                                document.createElement(
                                                                    "p"
                                                                );

                                                            validationMessage.className =
                                                                "assessment-template-question-validation";

                                                            validationMessage.textContent =
                                                                "A response is required.";

                                                            questionSection.appendChild(
                                                                validationMessage
                                                            );
                                                        }
                                                    }

                                                    return {
                                                        id:
                                                            question.id ||
                                                            "",
                                                        text:
                                                            question.text ||
                                                            "",
                                                        instructions:
                                                            question.instructions ||
                                                            "",
                                                        responseType:
                                                            question.responseType ||
                                                            "text",
                                                        required:
                                                            Boolean(
                                                                question.required
                                                            ),
                                                        options:
                                                            Array.isArray(
                                                                question.options
                                                            )
                                                                ? [
                                                                    ...question.options
                                                                ]
                                                                : [],
                                                        response,
                                                        order:
                                                            index
                                                    };
                                                }
                                            );

                                        if (
                                            hasMissingRequiredResponse
                                        ) {
                                            const firstValidation =
                                                reassessmentForm.querySelector(
                                                    ".assessment-template-question-validation"
                                                );

                                            firstValidation
                                                ?.closest(
                                                    ".client-assessment-question"
                                                )
                                                ?.scrollIntoView({
                                                    block:
                                                        "center"
                                                });

                                            return;
                                        }

                                        saveReassessmentButton.disabled =
                                            true;

                                        saveReassessmentButton.textContent =
                                            "Saving...";

                                        try {
                                            const result =
                                                await window.busyBodyz
                                                    .saveClientAssessment(
                                                        {
                                                            clientId:
                                                                client.id,
                                                            assessment:
                                                            {
                                                                templateId:
                                                                    assessment.templateId ||
                                                                    "",
                                                                templateName:
                                                                    assessment.templateName ||
                                                                    "Assessment",
                                                                templateVersion:
                                                                    assessment.templateVersion ||
                                                                    "1.0",
                                                                category:
                                                                    assessment.category ||
                                                                    "",
                                                                description:
                                                                    assessment.description ||
                                                                    "",
                                                                protocol:
                                                                    assessment.protocol ||
                                                                    "",
                                                                status:
                                                                    "Completed",
                                                                assessmentType:
                                                                    "Reassessment",
                                                                parentAssessmentId:
                                                                    assessment.id ||
                                                                    "",
                                                                baselineAssessmentId:
                                                                    assessment.baselineAssessmentId ||
                                                                    assessment.id ||
                                                                    "",
                                                                questions:
                                                                    reassessmentQuestions
                                                            }
                                                        }
                                                    );

                                            if (!result.success) {
                                                const errorMessage =
                                                    document.createElement(
                                                        "p"
                                                    );

                                                errorMessage.className =
                                                    "assessment-template-question-validation";

                                                errorMessage.textContent =
                                                    result.error ||
                                                    "Unable to save the reassessment.";

                                                reassessmentActions.appendChild(
                                                    errorMessage
                                                );

                                                saveReassessmentButton.disabled =
                                                    false;

                                                saveReassessmentButton.textContent =
                                                    "Save Reassessment";

                                                return;
                                            }

                                            const workspace =
                                                document.getElementById(
                                                    "workspace"
                                                );

                                            workspace.innerHTML =
                                                getClientAssessmentsPage(
                                                    result.client
                                                );

                                            initializeClientAssessmentsPage(
                                                result.client
                                            );
                                        } catch (error) {
                                            console.error(
                                                "Unable to save reassessment:",
                                                error
                                            );

                                            const errorMessage =
                                                document.createElement(
                                                    "p"
                                                );

                                            errorMessage.className =
                                                "assessment-template-question-validation";

                                            errorMessage.textContent =
                                                "An unexpected error occurred while saving the reassessment.";

                                            reassessmentActions.appendChild(
                                                errorMessage
                                            );

                                            saveReassessmentButton.disabled =
                                                false;

                                            saveReassessmentButton.textContent =
                                                "Save Reassessment";
                                        }
                                    }
                                );

                                reassessmentActions.appendChild(
                                    cancelButton
                                );

                                reassessmentActions.appendChild(
                                    saveReassessmentButton
                                );

                                reassessmentForm.appendChild(
                                    reassessmentActions
                                );

                                assessmentsList.appendChild(
                                    reassessmentForm
                                );
                            }
                        );

                        actions.appendChild(
                            reassessButton
                        );
                        card.appendChild(
                            actions
                        );

                        assessmentsList.appendChild(
                            card
                        );
                    }
                );
                // Batch 19B.6.2 — Client-specific history preferences and category refresh.
                const historyFilterKey = client.id == null || String(client.id).trim() === ""
                    ? null : "busybodyzAssessmentHistoryFilters:" + String(client.id);
                let savedHistoryFilters = { type: "all", category: "all" };
                try {
                    const saved = historyFilterKey && JSON.parse(localStorage.getItem(historyFilterKey));
                    if (saved && typeof saved === "object") {
                        if (["all", "initial", "reassessment"].includes(saved.type)) savedHistoryFilters.type = saved.type;
                        if (typeof saved.category === "string" && saved.category.startsWith("category:")) savedHistoryFilters.category = saved.category;
                    }
                } catch (error) {
                    console.warn("Unable to read assessment filter preferences:", error);
                }
                const saveHistoryFilters = () => {
                    if (!historyFilterKey) return;
                    try {
                        localStorage.setItem(historyFilterKey, JSON.stringify(savedHistoryFilters));
                    } catch (error) {
                        console.warn("Unable to save assessment filter preferences:", error);
                    }
                };
                const getHistoryCards = () => Array.from(assessmentsList.children)
                    .filter(element => element.hasAttribute("data-history-date"));
                const populateHistoryCategories = () => {
                    const categories = [...new Set(getHistoryCards().map(card => card.dataset.historyCategory || "Uncategorized"))]
                        .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
                    historyCategorySelect.replaceChildren();
                    for (const [value, label] of [["all", "All Categories"], ...categories.map(category => ["category:" + category, category])]) {
                        const option = document.createElement("option");
                        option.value = value;
                        option.textContent = label;
                        historyCategorySelect.appendChild(option);
                    }
                    historyCategorySelect.value = Array.from(historyCategorySelect.options).some(option => option.value === savedHistoryFilters.category)
                        ? savedHistoryFilters.category : "all";
                };
                historyTypeSelect.value = savedHistoryFilters.type;
                populateHistoryCategories();

                const refreshHistoryCategories = async () => {
                    try {
                        const result = await window.busyBodyz.getAssessmentTemplates();
                        if (!result?.success || !Array.isArray(result.templates) || !assessmentsList.contains(historyCategorySelect) || !historyCategorySelect.isConnected) return;
                        const templateMap = new Map(result.templates.filter(template => template.id != null).map(template => [String(template.id), template]));
                        getHistoryCards().forEach(card => {
                            const template = templateMap.get(card.dataset.historyTemplateId);
                            const currentCategory = String(template?.category || "").trim();
                            // Preserve saved snapshot when the template is missing or has no category.
                            if (currentCategory) card.dataset.historyCategory = currentCategory;
                            const meta = card.querySelector('[data-history-meta="true"]');
                            if (meta) meta.textContent = `${card.dataset.historyTypeLabel} • ${card.dataset.historyCategory} • Version ${card.dataset.historyVersion}`;
                        });
                        populateHistoryCategories();
                        applyHistoryFilters();
                    } catch (error) {
                        console.error("Unable to refresh assessment history categories:", error);
                    }
                };
                // Batch 19B.1.3A — No matching assessments message.

                const historyNoMatchesMessage =
                    document.createElement("p");

                historyNoMatchesMessage.textContent =
                    "No assessments match your search and filters.";
                historyNoMatchesMessage.style.cssText =
                    "font-size:14px;" +
                    "color:#666;" +
                    "margin:12px 0;";

                historyNoMatchesMessage.setAttribute(
                    "role",
                    "status"
                );

                historyNoMatchesMessage.hidden = true;


                // Batch 19B.4.1 — Assessment history results counter.

                const historyResultsCounter =
                    document.createElement("p");

                historyResultsCounter.id =
                    "assessment-history-results-counter";

                historyResultsCounter.style.fontSize =
                    "0.9rem";

                historyResultsCounter.style.fontWeight =
                    "500";

                historyResultsCounter.style.margin =
                    "8px 0";

                historyResultsCounter.setAttribute(
                    "aria-live",
                    "polite"
                );

                const totalHistoryAssessments =
                    Array.from(assessmentsList.children)
                        .filter((element) =>
                            element.hasAttribute(
                                "data-history-date"
                            )
                        ).length;

                historyResultsCounter.textContent =
                    `Showing ${totalHistoryAssessments} of ${totalHistoryAssessments} assessments`;

                // Batch 19B.5.1 — Clear assessment history filters.

                const clearHistoryFiltersButton =
                    document.createElement("button");

                clearHistoryFiltersButton.type =
                    "button";

                clearHistoryFiltersButton.id =
                    "clear-assessment-history-filters";

                clearHistoryFiltersButton.className =
                    "secondary-btn";

                clearHistoryFiltersButton.textContent =
                    "Clear Filters";

                clearHistoryFiltersButton.style.margin =
                    "8px 0";



                // Batch 19B.5.2 — Compact assessment history toolbar.

                const historyToolbar =
                    document.createElement("div");

                historyToolbar.id =
                    "assessment-history-toolbar";

                historyToolbar.style.cssText =
                    "display:flex;" +
                    "flex-direction:column;" +
                    "gap:8px;" +
                    "width:100%;" +
                    "margin:12px 0;";

                const historyFilterRow =
                    document.createElement("div");

                historyFilterRow.style.cssText =
                    "display:grid;" +
                    "grid-template-columns:repeat(auto-fit,minmax(160px,1fr));" +
                    "gap:8px;" +
                    "align-items:center;";

                historySearchInput.style.width = "100%";
                historySearchInput.style.margin = "0";
                historySearchInput.style.boxSizing = "border-box";

                [
                    historySortSelect,
                    historyTypeSelect,
                    historyCategorySelect,
                    clearHistoryFiltersButton
                ].forEach((control) => {

                    control.style.width = "100%";
                    control.style.margin = "0";
                    control.style.minWidth = "0";
                    control.style.boxSizing = "border-box";

                    historyFilterRow.appendChild(control);
                });

                historySearchInput.before(
                    historyToolbar
                );

                historyToolbar.appendChild(
                    historySearchInput
                );

                historyToolbar.appendChild(
                    historyFilterRow
                );

                historyToolbar.after(
                    historyResultsCounter
                );

                historyResultsCounter.after(
                    historyNoMatchesMessage
                );


                // Batch 19B.3.3 — Combined assessment search, type and category filtering.
                // Replaces Batch 19B.2.3.

                const applyHistoryFilters = () => {

                    const searchTerm =
                        historySearchInput.value
                            .trim()
                            .toLowerCase();

                    const selectedType =
                        historyTypeSelect.value;

                    const selectedCategory =
                        historyCategorySelect.value;

                    const historyCards =
                        Array.from(assessmentsList.children)
                            .filter((element) =>
                                element.hasAttribute("data-history-date")
                            );

                    historyCards.forEach((historyCard) => {

                        const assessmentName =
                            (historyCard.dataset.historyName || "")
                                .toLowerCase();

                        const assessmentType =
                            historyCard.dataset.historyType || "";

                        const assessmentCategory =
                            historyCard.dataset.historyCategory ||
                            "Uncategorized";

                        const matchesName =
                            assessmentName.includes(searchTerm);

                        const matchesType =
                            selectedType === "all" ||
                            assessmentType === selectedType;

                        const matchesCategory =
                            selectedCategory === "all" ||
                            selectedCategory ===
                            "category:" + assessmentCategory;

                        historyCard.hidden =
                            !(matchesName &&
                                matchesType &&
                                matchesCategory);
                    });

                    historyNoMatchesMessage.hidden =
                        historyCards.some(
                            (historyCard) => !historyCard.hidden
                        );
                    // Batch 19B.4.2 — Dynamic assessment results counter.

                    const matchingAssessmentCount =
                        historyCards.filter(
                            (historyCard) =>
                                !historyCard.hidden
                        ).length;

                    historyResultsCounter.textContent =
                        `Showing ${matchingAssessmentCount} of ${historyCards.length} assessments`;
                };

                historySearchInput.addEventListener(
                    "input",
                    applyHistoryFilters
                );

                historyTypeSelect.addEventListener("change", () => {
                    savedHistoryFilters.type = historyTypeSelect.value;
                    saveHistoryFilters();
                    applyHistoryFilters();
                });
                historyCategorySelect.addEventListener("change", () => {
                    savedHistoryFilters.category = historyCategorySelect.value;
                    saveHistoryFilters();
                    applyHistoryFilters();
                });
                clearHistoryFiltersButton.addEventListener("click", () => {
                    historySearchInput.value = "";
                    historyTypeSelect.value = "all";
                    historyCategorySelect.value = "all";
                    savedHistoryFilters = { type: "all", category: "all" };
                    saveHistoryFilters();
                    applyHistoryFilters();
                });
                applyHistoryFilters();
                refreshHistoryCategories();
                // Batch 19A.4.3 — Sort existing assessment cards.
                // Batch 19B.6.1A — Assessment history sorting preference key.
                const HISTORY_SORT_STORAGE_KEY =
                    "busybodyzAssessmentHistorySort";
                historySortSelect.addEventListener(
                    "change",
                    () => {
                        // Batch 19B.6.1B — Save selected sorting preference.
                        try {
                            localStorage.setItem(
                                HISTORY_SORT_STORAGE_KEY,
                                historySortSelect.value
                            );
                        } catch (error) {
                            console.warn(
                                "Unable to save assessment sorting preference:",
                                error
                            );
                        }
                        const historyCards =
                            Array.from(assessmentsList.children)
                                .filter((element) =>
                                    element.hasAttribute("data-history-date")
                                );

                        historyCards.sort((cardA, cardB) => {

                            const dateA =
                                Number(cardA.dataset.historyDate);

                            const dateB =
                                Number(cardB.dataset.historyDate);

                            if (historySortSelect.value === "name") {
                                return cardA.dataset.historyName.localeCompare(
                                    cardB.dataset.historyName,
                                    undefined,
                                    { sensitivity: "base" }
                                ) || dateB - dateA;
                            }

                            if (historySortSelect.value === "oldest") {
                                return dateA - dateB;
                            }

                            return dateB - dateA;
                        });

                        historyCards.forEach((historyCard) => {
                            assessmentsList.appendChild(historyCard);
                        });
                    }
                );
                // Batch 19B.6.1C — Restore saved sorting preference.

                try {
                    const savedHistorySort =
                        localStorage.getItem(
                            HISTORY_SORT_STORAGE_KEY
                        );

                    const validHistorySortOptions = [
                        "newest",
                        "oldest",
                        "name"
                    ];

                    historySortSelect.value =
                        validHistorySortOptions.includes(
                            savedHistorySort
                        )
                            ? savedHistorySort
                            : "newest";

                } catch (error) {
                    historySortSelect.value = "newest";

                    console.warn(
                        "Unable to restore assessment sorting preference:",
                        error
                    );
                }

                historySortSelect.dispatchEvent(
                    new Event("change")
                );
            }
        }

        if (!backButton) {
            return;
        }

        backButton.addEventListener("click", () => {
            const workspace =
                document.getElementById("workspace");

            workspace.innerHTML =
                getClientProfilePage(client);

            initializeClientProfilePage(client);
        });

        if (manageTemplatesButton) {
            manageTemplatesButton.addEventListener(
                "click",
                () => {
                    const workspace =
                        document.getElementById("workspace");

                    workspace.innerHTML =
                        getAssessmentTemplatesPage(client);

                    initializeAssessmentTemplatesPage(client);
                }
            );
        }

        if (
            addAssessmentButton &&
            assessmentsList
        ) {
            addAssessmentButton.addEventListener(
                "click",
                async () => {
                    assessmentsList.innerHTML = "";

                    const selectionPanel =
                        document.createElement("div");

                    selectionPanel.className =
                        "assessment-template-selection";

                    const heading =
                        document.createElement("h3");

                    heading.textContent =
                        "Select Assessment Template";

                    const instructions =
                        document.createElement("p");

                    instructions.textContent =
                        "Choose an active assessment template to begin a new assessment for this client.";

                    selectionPanel.appendChild(
                        heading
                    );

                    selectionPanel.appendChild(
                        instructions
                    );

                    const cancelButton =
                        document.createElement("button");

                    cancelButton.type = "button";
                    cancelButton.className =
                        "secondary-btn";

                    cancelButton.textContent =
                        "Cancel";

                    cancelButton.addEventListener(
                        "click",
                        () => {
                            const workspace =
                                document.getElementById(
                                    "workspace"
                                );

                            workspace.innerHTML =
                                getClientAssessmentsPage(
                                    client
                                );

                            initializeClientAssessmentsPage(
                                client
                            );
                        }
                    );

                    selectionPanel.appendChild(
                        cancelButton
                    );

                    assessmentsList.appendChild(
                        selectionPanel
                    );

                    try {
                        const result =
                            await window.busyBodyz
                                .getAssessmentTemplates();

                        if (!result.success) {
                            const errorMessage =
                                document.createElement(
                                    "p"
                                );

                            errorMessage.textContent =
                                result.error ||
                                "Unable to load assessment templates.";

                            selectionPanel.appendChild(
                                errorMessage
                            );

                            return;
                        }

                        const templates =
                            Array.isArray(
                                result.templates
                            )
                                ? result.templates
                                : [];

                        const activeTemplates =
                            templates.filter(
                                (template) =>
                                    String(
                                        template?.status ||
                                        "Active"
                                    )
                                        .trim()
                                        .toLowerCase() ===
                                    "active"
                            );

                        if (
                            activeTemplates.length === 0
                        ) {
                            const emptyState =
                                document.createElement(
                                    "div"
                                );

                            emptyState.className =
                                "empty-state";

                            const emptyHeading =
                                document.createElement(
                                    "h3"
                                );

                            emptyHeading.textContent =
                                "No active assessment templates";

                            const emptyMessage =
                                document.createElement(
                                    "p"
                                );

                            emptyMessage.textContent =
                                "Create or activate an assessment template before starting a client assessment.";

                            emptyState.appendChild(
                                emptyHeading
                            );

                            emptyState.appendChild(
                                emptyMessage
                            );

                            selectionPanel.appendChild(
                                emptyState
                            );

                            return;
                        }

                        const templateList =
                            document.createElement(
                                "div"
                            );

                        templateList.className =
                            "assessment-template-selection-list";

                        activeTemplates.forEach(
                            (template) => {
                                const templateCard =
                                    document.createElement(
                                        "div"
                                    );

                                templateCard.className =
                                    "assessment-template-card";

                                const templateName =
                                    document.createElement(
                                        "h3"
                                    );

                                templateName.textContent =
                                    template.templateName ||
                                    "Unnamed Template";

                                const templateMeta =
                                    document.createElement(
                                        "p"
                                    );

                                templateMeta.className =
                                    "assessment-template-meta";

                                const category =
                                    template.category ||
                                    "Uncategorized";

                                const questions =
                                    Array.isArray(
                                        template.questions
                                    )
                                        ? template.questions
                                        : [];

                                templateMeta.textContent =
                                    `${category} • ${questions.length} ${questions.length === 1
                                        ? "question"
                                        : "questions"
                                    }`;

                                const selectButton =
                                    document.createElement(
                                        "button"
                                    );

                                selectButton.type =
                                    "button";

                                selectButton.className =
                                    "primary-btn";

                                selectButton.textContent =
                                    "Select Template";

                                selectButton.addEventListener(
                                    "click",
                                    () => {
                                        assessmentsList.innerHTML =
                                            "";

                                        const assessmentForm =
                                            document.createElement(
                                                "div"
                                            );

                                        assessmentForm.className =
                                            "client-assessment-form";

                                        const assessmentHeader =
                                            document.createElement(
                                                "div"
                                            );

                                        const assessmentTitle =
                                            document.createElement(
                                                "h3"
                                            );

                                        assessmentTitle.textContent =
                                            template.templateName ||
                                            "Assessment";

                                        const assessmentMeta =
                                            document.createElement(
                                                "p"
                                            );

                                        assessmentMeta.className =
                                            "assessment-template-meta";

                                        assessmentMeta.textContent =
                                            `${template.category ||
                                            "Uncategorized"
                                            } • Version ${template.version ||
                                            "1.0"
                                            }`;

                                        assessmentHeader.appendChild(
                                            assessmentTitle
                                        );

                                        assessmentHeader.appendChild(
                                            assessmentMeta
                                        );

                                        assessmentForm.appendChild(
                                            assessmentHeader
                                        );

                                        if (template.description) {
                                            const description =
                                                document.createElement(
                                                    "p"
                                                );

                                            description.className =
                                                "assessment-template-description";

                                            description.textContent =
                                                template.description;

                                            assessmentForm.appendChild(
                                                description
                                            );
                                        }

                                        if (template.protocol) {
                                            const protocolSection =
                                                document.createElement(
                                                    "div"
                                                );

                                            protocolSection.className =
                                                "assessment-template-protocol-preview";

                                            const protocolHeading =
                                                document.createElement(
                                                    "strong"
                                                );

                                            protocolHeading.textContent =
                                                "Assessment Protocol / Instructions";

                                            const protocolText =
                                                document.createElement(
                                                    "p"
                                                );

                                            protocolText.className =
                                                "assessment-template-description";

                                            protocolText.textContent =
                                                template.protocol;

                                            protocolSection.appendChild(
                                                protocolHeading
                                            );

                                            protocolSection.appendChild(
                                                protocolText
                                            );

                                            assessmentForm.appendChild(
                                                protocolSection
                                            );
                                        }

                                        const templateQuestions =
                                            Array.isArray(
                                                template.questions
                                            )
                                                ? template.questions
                                                : [];

                                        templateQuestions.forEach(
                                            (
                                                question,
                                                index
                                            ) => {
                                                const questionSection =
                                                    document.createElement(
                                                        "div"
                                                    );

                                                questionSection.className =
                                                    "client-assessment-question";

                                                const questionLabel =
                                                    document.createElement(
                                                        "label"
                                                    );

                                                questionLabel.textContent =
                                                    `Question ${index + 1
                                                    }: ${question.text ||
                                                    ""
                                                    }`;

                                                questionSection.appendChild(
                                                    questionLabel
                                                );

                                                if (
                                                    question.instructions
                                                ) {
                                                    const instructions =
                                                        document.createElement(
                                                            "p"
                                                        );

                                                    instructions.className =
                                                        "assessment-template-description";

                                                    instructions.textContent =
                                                        question.instructions;

                                                    questionSection.appendChild(
                                                        instructions
                                                    );
                                                }

                                                let responseControl =
                                                    null;

                                                const responseType =
                                                    question.responseType ||
                                                    "text";

                                                if (
                                                    responseType ===
                                                    "number"
                                                ) {
                                                    responseControl =
                                                        document.createElement(
                                                            "input"
                                                        );

                                                    responseControl.type =
                                                        "number";
                                                } else if (
                                                    responseType ===
                                                    "yes-no"
                                                ) {
                                                    responseControl =
                                                        document.createElement(
                                                            "select"
                                                        );

                                                    const blankOption =
                                                        document.createElement(
                                                            "option"
                                                        );

                                                    blankOption.value =
                                                        "";

                                                    blankOption.textContent =
                                                        "Select";

                                                    const yesOption =
                                                        document.createElement(
                                                            "option"
                                                        );

                                                    yesOption.value =
                                                        "Yes";

                                                    yesOption.textContent =
                                                        "Yes";

                                                    const noOption =
                                                        document.createElement(
                                                            "option"
                                                        );

                                                    noOption.value =
                                                        "No";

                                                    noOption.textContent =
                                                        "No";

                                                    responseControl.appendChild(
                                                        blankOption
                                                    );

                                                    responseControl.appendChild(
                                                        yesOption
                                                    );

                                                    responseControl.appendChild(
                                                        noOption
                                                    );
                                                } else if (
                                                    responseType ===
                                                    "multiple-choice"
                                                ) {
                                                    responseControl =
                                                        document.createElement(
                                                            "select"
                                                        );

                                                    const blankOption =
                                                        document.createElement(
                                                            "option"
                                                        );

                                                    blankOption.value =
                                                        "";

                                                    blankOption.textContent =
                                                        "Select";

                                                    responseControl.appendChild(
                                                        blankOption
                                                    );

                                                    const options =
                                                        Array.isArray(
                                                            question.options
                                                        )
                                                            ? question.options
                                                            : [];

                                                    options.forEach(
                                                        (
                                                            optionValue
                                                        ) => {
                                                            const option =
                                                                document.createElement(
                                                                    "option"
                                                                );

                                                            option.value =
                                                                optionValue;

                                                            option.textContent =
                                                                optionValue;

                                                            responseControl.appendChild(
                                                                option
                                                            );
                                                        }
                                                    );
                                                } else {
                                                    responseControl =
                                                        document.createElement(
                                                            "textarea"
                                                        );

                                                    responseControl.rows =
                                                        3;
                                                }

                                                responseControl.className =
                                                    "client-assessment-response";

                                                responseControl.dataset.questionId =
                                                    question.id || "";

                                                responseControl.dataset.responseType =
                                                    responseType;

                                                if (
                                                    question.required
                                                ) {
                                                    responseControl.required =
                                                        true;

                                                    const requiredText =
                                                        document.createElement(
                                                            "span"
                                                        );

                                                    requiredText.textContent =
                                                        " Required";

                                                    questionLabel.appendChild(
                                                        requiredText
                                                    );
                                                }

                                                questionSection.appendChild(
                                                    responseControl
                                                );

                                                assessmentForm.appendChild(
                                                    questionSection
                                                );
                                            }
                                        );

                                        const actions =
                                            document.createElement(
                                                "div"
                                            );

                                        actions.className =
                                            "client-assessments-actions";

                                        const cancelAssessmentButton =
                                            document.createElement(
                                                "button"
                                            );

                                        cancelAssessmentButton.type =
                                            "button";

                                        cancelAssessmentButton.className =
                                            "secondary-btn";

                                        cancelAssessmentButton.textContent =
                                            "Cancel";

                                        cancelAssessmentButton.addEventListener(
                                            "click",
                                            () => {
                                                const workspace =
                                                    document.getElementById(
                                                        "workspace"
                                                    );

                                                workspace.innerHTML =
                                                    getClientAssessmentsPage(
                                                        client
                                                    );

                                                initializeClientAssessmentsPage(
                                                    client
                                                );
                                            }
                                        );

                                        const saveAssessmentButton =
                                            document.createElement(
                                                "button"
                                            );

                                        saveAssessmentButton.type =
                                            "button";

                                        saveAssessmentButton.className =
                                            "primary-btn";

                                        saveAssessmentButton.textContent =
                                            "Save Assessment";

                                        saveAssessmentButton.addEventListener(
                                            "click",
                                            async () => {
                                                assessmentForm
                                                    .querySelectorAll(
                                                        ".assessment-template-question-validation"
                                                    )
                                                    .forEach(
                                                        (message) => {
                                                            message.remove();
                                                        }
                                                    );

                                                const responseControls =
                                                    Array.from(
                                                        assessmentForm.querySelectorAll(
                                                            ".client-assessment-response"
                                                        )
                                                    );

                                                let hasMissingRequiredResponse =
                                                    false;

                                                const assessmentQuestions =
                                                    templateQuestions.map(
                                                        (
                                                            question,
                                                            index
                                                        ) => {
                                                            const responseControl =
                                                                responseControls[
                                                                index
                                                                ];

                                                            const response =
                                                                responseControl
                                                                    ?.value
                                                                    ?.trim() ||
                                                                "";

                                                            if (
                                                                question.required &&
                                                                !response
                                                            ) {
                                                                hasMissingRequiredResponse =
                                                                    true;

                                                                const questionSection =
                                                                    responseControl
                                                                        ?.closest(
                                                                            ".client-assessment-question"
                                                                        );

                                                                if (
                                                                    questionSection
                                                                ) {
                                                                    const validationMessage =
                                                                        document.createElement(
                                                                            "p"
                                                                        );

                                                                    validationMessage.className =
                                                                        "assessment-template-question-validation";

                                                                    validationMessage.textContent =
                                                                        "A response is required.";

                                                                    questionSection.appendChild(
                                                                        validationMessage
                                                                    );
                                                                }
                                                            }

                                                            return {
                                                                id:
                                                                    question.id ||
                                                                    "",
                                                                text:
                                                                    question.text ||
                                                                    "",
                                                                instructions:
                                                                    question.instructions ||
                                                                    "",
                                                                responseType:
                                                                    question.responseType ||
                                                                    "text",
                                                                required:
                                                                    Boolean(
                                                                        question.required
                                                                    ),
                                                                options:
                                                                    Array.isArray(
                                                                        question.options
                                                                    )
                                                                        ? [
                                                                            ...question.options
                                                                        ]
                                                                        : [],
                                                                response,
                                                                order:
                                                                    index
                                                            };
                                                        }
                                                    );

                                                if (
                                                    hasMissingRequiredResponse
                                                ) {
                                                    const firstValidation =
                                                        assessmentForm.querySelector(
                                                            ".assessment-template-question-validation"
                                                        );

                                                    firstValidation
                                                        ?.closest(
                                                            ".client-assessment-question"
                                                        )
                                                        ?.scrollIntoView({
                                                            block:
                                                                "center"
                                                        });

                                                    return;
                                                }

                                                saveAssessmentButton.disabled =
                                                    true;

                                                saveAssessmentButton.textContent =
                                                    "Saving...";

                                                try {
                                                    const result =
                                                        await window.busyBodyz
                                                            .saveClientAssessment(
                                                                {
                                                                    clientId:
                                                                        client.id,
                                                                    assessment:
                                                                    {
                                                                        templateId:
                                                                            template.id,
                                                                        templateName:
                                                                            template.templateName ||
                                                                            "Assessment",
                                                                        templateVersion:
                                                                            template.version ||
                                                                            "1.0",
                                                                        category:
                                                                            template.category ||
                                                                            "",
                                                                        description:
                                                                            template.description ||
                                                                            "",
                                                                        protocol:
                                                                            template.protocol ||
                                                                            "",
                                                                        status:
                                                                            "Completed",
                                                                        questions:
                                                                            assessmentQuestions
                                                                    }
                                                                }
                                                            );

                                                    if (
                                                        !result.success
                                                    ) {
                                                        const errorMessage =
                                                            document.createElement(
                                                                "p"
                                                            );

                                                        errorMessage.className =
                                                            "assessment-template-question-validation";

                                                        errorMessage.textContent =
                                                            result.error ||
                                                            "Unable to save the assessment.";

                                                        actions.appendChild(
                                                            errorMessage
                                                        );

                                                        saveAssessmentButton.disabled =
                                                            false;

                                                        saveAssessmentButton.textContent =
                                                            "Save Assessment";

                                                        return;
                                                    }

                                                    const workspace =
                                                        document.getElementById(
                                                            "workspace"
                                                        );

                                                    workspace.innerHTML =
                                                        getClientAssessmentsPage(
                                                            result.client
                                                        );

                                                    initializeClientAssessmentsPage(
                                                        result.client
                                                    );
                                                } catch (
                                                error
                                                ) {
                                                    console.error(
                                                        "Unable to save client assessment:",
                                                        error
                                                    );

                                                    const errorMessage =
                                                        document.createElement(
                                                            "p"
                                                        );

                                                    errorMessage.className =
                                                        "assessment-template-question-validation";

                                                    errorMessage.textContent =
                                                        "An unexpected error occurred while saving the assessment.";

                                                    actions.appendChild(
                                                        errorMessage
                                                    );

                                                    saveAssessmentButton.disabled =
                                                        false;

                                                    saveAssessmentButton.textContent =
                                                        "Save Assessment";
                                                }
                                            }
                                        );

                                        actions.appendChild(
                                            cancelAssessmentButton
                                        );

                                        actions.appendChild(
                                            saveAssessmentButton
                                        );

                                        assessmentForm.appendChild(
                                            actions
                                        );

                                        assessmentsList.appendChild(
                                            assessmentForm
                                        );
                                    }
                                );

                                templateCard.appendChild(
                                    templateName
                                );

                                templateCard.appendChild(
                                    templateMeta
                                );

                                templateCard.appendChild(
                                    selectButton
                                );

                                templateList.appendChild(
                                    templateCard
                                );
                            }
                        );

                        selectionPanel.appendChild(
                            templateList
                        );
                    } catch (error) {
                        console.error(
                            "Unable to load assessment templates for client assessment:",
                            error
                        );

                        const errorMessage =
                            document.createElement("p");

                        errorMessage.textContent =
                            "An unexpected error occurred while loading assessment templates.";

                        selectionPanel.appendChild(
                            errorMessage
                        );
                    }
                }
            );
        }
    }
    async function initializeAssessmentTemplatesPage(client) {
        const backButton = document.getElementById(
            "back-to-client-assessments-button"
        );

        const addTemplateButton = document.getElementById(
            "add-assessment-template-button"
        );

        const cancelTemplateButton = document.getElementById(
            "cancel-assessment-template-button"
        );

        const templateFormPanel = document.getElementById(
            "assessment-template-form-panel"
        );

        const templateForm = document.getElementById(
            "assessment-template-form"
        );

        const templateNameInput = document.getElementById(
            "assessment-template-name"
        );

        const templatesList = document.getElementById(
            "assessment-templates-list"
        );
        const addQuestionButton = document.getElementById(
            "add-assessment-question-button"
        );

        const questionsList = document.getElementById(
            "assessment-template-questions-list"
        );

        let assessmentTemplateStatusFilter = "All";
        let assessmentTemplateSearchTerm = "";
        let assessmentTemplateSortOrder = "updated-desc";

        if (!backButton) {
            return;
        }

        async function renderAssessmentTemplates() {
            if (!templatesList) {
                return;
            }

            try {
                const result =
                    await window.busyBodyz.getAssessmentTemplates();

                if (!result.success) {
                    templatesList.innerHTML = "";

                    const errorState =
                        document.createElement("div");

                    errorState.className = "empty-state";

                    const heading =
                        document.createElement("h3");

                    heading.textContent =
                        "Unable to load assessment templates";

                    const message =
                        document.createElement("p");

                    message.textContent =
                        result.error ||
                        "Assessment templates could not be loaded.";

                    errorState.appendChild(heading);
                    errorState.appendChild(message);

                    templatesList.appendChild(errorState);

                    return;
                }

                const templates = result.templates || [];

                templatesList.innerHTML = "";

                if (templates.length === 0) {
                    const emptyState =
                        document.createElement("div");

                    emptyState.className = "empty-state";

                    const heading =
                        document.createElement("h3");

                    heading.textContent =
                        "No assessment templates yet";

                    const message =
                        document.createElement("p");

                    message.textContent =
                        "Create your first assessment template to begin building editable questions and testing protocols.";

                    emptyState.appendChild(heading);
                    emptyState.appendChild(message);

                    templatesList.appendChild(emptyState);

                    return;
                }

                const filterBar =
                    document.createElement("div");

                filterBar.className =
                    "assessment-template-status-filters";

                const searchInput =
                    document.createElement("input");

                searchInput.type = "search";
                searchInput.className =
                    "assessment-template-search-input";

                searchInput.placeholder =
                    "Search templates by name or category";

                searchInput.value =
                    assessmentTemplateSearchTerm;

                searchInput.setAttribute(
                    "aria-label",
                    "Search assessment templates by name or category"
                );

                searchInput.addEventListener(
                    "input",
                    async (event) => {
                        assessmentTemplateSearchTerm =
                            event.target.value;

                        await renderAssessmentTemplates();

                        const refreshedSearchInput =
                            document.querySelector(
                                ".assessment-template-search-input"
                            );

                        if (refreshedSearchInput) {
                            refreshedSearchInput.focus();

                            const cursorPosition =
                                refreshedSearchInput.value.length;

                            refreshedSearchInput.setSelectionRange(
                                cursorPosition,
                                cursorPosition
                            );
                        }
                    }
                );

                filterBar.appendChild(
                    searchInput
                );

                const filterStatuses = [
                    "All",
                    "Active",
                    "Inactive"
                ];

                filterStatuses.forEach((status) => {
                    const filterButton =
                        document.createElement("button");

                    filterButton.type = "button";

                    filterButton.className =
                        status === assessmentTemplateStatusFilter
                            ? "primary-btn"
                            : "secondary-btn";

                    filterButton.textContent = status;

                    filterButton.addEventListener(
                        "click",
                        async () => {
                            assessmentTemplateStatusFilter =
                                status;

                            await renderAssessmentTemplates();
                        }
                    );

                    filterBar.appendChild(
                        filterButton
                    );
                });

                const sortSelect =
                    document.createElement("select");

                sortSelect.className =
                    "assessment-template-sort-select";

                sortSelect.setAttribute(
                    "aria-label",
                    "Sort assessment templates"
                );

                const sortOptions = [
                    {
                        value: "updated-desc",
                        label: "Recently Updated"
                    },
                    {
                        value: "name-asc",
                        label: "Name A–Z"
                    },
                    {
                        value: "name-desc",
                        label: "Name Z–A"
                    },
                    {
                        value: "category-asc",
                        label: "Category A–Z"
                    }
                ];

                sortOptions.forEach((sortOption) => {
                    const option =
                        document.createElement("option");

                    option.value =
                        sortOption.value;

                    option.textContent =
                        sortOption.label;

                    sortSelect.appendChild(option);
                });

                sortSelect.value =
                    assessmentTemplateSortOrder;

                sortSelect.addEventListener(
                    "change",
                    async (event) => {
                        assessmentTemplateSortOrder =
                            event.target.value;

                        await renderAssessmentTemplates();
                    }
                );

                filterBar.appendChild(
                    sortSelect
                );

                templatesList.appendChild(
                    filterBar
                );

                const normalizedSearchTerm =
                    assessmentTemplateSearchTerm
                        .trim()
                        .toLowerCase();

                const filteredTemplates =
                    templates.filter((template) => {
                        const templateStatus =
                            String(
                                template?.status || "Active"
                            )
                                .trim()
                                .toLowerCase();

                        const matchesStatus =
                            assessmentTemplateStatusFilter === "All" ||
                            templateStatus ===
                            assessmentTemplateStatusFilter.toLowerCase();

                        if (!matchesStatus) {
                            return false;
                        }

                        if (!normalizedSearchTerm) {
                            return true;
                        }

                        const templateName =
                            String(
                                template?.templateName || ""
                            )
                                .trim()
                                .toLowerCase();

                        const category =
                            String(
                                template?.category || ""
                            )
                                .trim()
                                .toLowerCase();

                        return (
                            templateName.includes(
                                normalizedSearchTerm
                            ) ||
                            category.includes(
                                normalizedSearchTerm
                            )
                        );
                    });

                const sortedTemplates =
                    [...filteredTemplates].sort(
                        (templateA, templateB) => {
                            const nameA =
                                String(
                                    templateA?.templateName || ""
                                ).trim();

                            const nameB =
                                String(
                                    templateB?.templateName || ""
                                ).trim();

                            const categoryA =
                                String(
                                    templateA?.category || ""
                                ).trim();

                            const categoryB =
                                String(
                                    templateB?.category || ""
                                ).trim();

                            if (
                                assessmentTemplateSortOrder ===
                                "name-asc"
                            ) {
                                return nameA.localeCompare(
                                    nameB,
                                    undefined,
                                    {
                                        sensitivity: "base"
                                    }
                                );
                            }

                            if (
                                assessmentTemplateSortOrder ===
                                "name-desc"
                            ) {
                                return nameB.localeCompare(
                                    nameA,
                                    undefined,
                                    {
                                        sensitivity: "base"
                                    }
                                );
                            }

                            if (
                                assessmentTemplateSortOrder ===
                                "category-asc"
                            ) {
                                const categoryComparison =
                                    categoryA.localeCompare(
                                        categoryB,
                                        undefined,
                                        {
                                            sensitivity: "base"
                                        }
                                    );

                                if (categoryComparison !== 0) {
                                    return categoryComparison;
                                }

                                return nameA.localeCompare(
                                    nameB,
                                    undefined,
                                    {
                                        sensitivity: "base"
                                    }
                                );
                            }

                            const updatedTimeA =
                                Date.parse(
                                    templateA?.updatedAt ||
                                    templateA?.createdAt ||
                                    ""
                                ) || 0;

                            const updatedTimeB =
                                Date.parse(
                                    templateB?.updatedAt ||
                                    templateB?.createdAt ||
                                    ""
                                ) || 0;

                            return updatedTimeB - updatedTimeA;
                        }
                    );

                if (sortedTemplates.length === 0) {
                    const emptyState =
                        document.createElement("div");

                    emptyState.className = "empty-state";

                    const heading =
                        document.createElement("h3");

                    heading.textContent =
                        "No matching assessment templates";

                    const message =
                        document.createElement("p");

                    if (normalizedSearchTerm) {
                        message.textContent =
                            "No templates match the current search and status filter.";
                    } else {
                        message.textContent =
                            `There are currently no ${assessmentTemplateStatusFilter.toLowerCase()} assessment templates.`;
                    }

                    emptyState.appendChild(heading);
                    emptyState.appendChild(message);

                    templatesList.appendChild(emptyState);

                    return;
                }

                sortedTemplates.forEach((template) => {
                    const card =
                        document.createElement("div");

                    card.className =
                        "assessment-template-card";

                    const header =
                        document.createElement("div");

                    header.className =
                        "assessment-template-card-header";

                    const titleArea =
                        document.createElement("div");

                    const title =
                        document.createElement("h3");

                    title.textContent =
                        template.templateName ||
                        "Unnamed Template";

                    const meta =
                        document.createElement("p");

                    const category =
                        template.category ||
                        "Uncategorized";

                    const version =
                        template.version ||
                        "1.0";

                    meta.textContent =
                        `${category} • Version ${version}`;

                    titleArea.appendChild(title);
                    titleArea.appendChild(meta);

                    const status =
                        document.createElement("span");

                    status.className =
                        "assessment-template-status";

                    status.textContent =
                        template.status ||
                        "Active";

                    header.appendChild(titleArea);
                    header.appendChild(status);

                    card.appendChild(header);

                    const templateDetails =
                        document.createElement("p");

                    templateDetails.className =
                        "assessment-template-meta";

                    const questions =
                        Array.isArray(template.questions)
                            ? template.questions
                            : [];

                    const questionCount =
                        questions.length;

                    const questionLabel =
                        questionCount === 1
                            ? "question"
                            : "questions";

                    const updatedDate =
                        template.updatedAt
                            ? new Date(
                                template.updatedAt
                            ).toLocaleDateString()
                            : "";

                    templateDetails.textContent =
                        updatedDate
                            ? `${questionCount} ${questionLabel} • Updated ${updatedDate}`
                            : `${questionCount} ${questionLabel}`;

                    card.appendChild(
                        templateDetails
                    );

                    const questionTypeCounts =
                        questions.reduce(
                            (counts, question) => {
                                const responseType =
                                    typeof question === "object"
                                        ? question?.responseType || "text"
                                        : "text";

                                if (responseType === "number") {
                                    counts.number += 1;
                                } else if (responseType === "yes-no") {
                                    counts.yesNo += 1;
                                } else if (
                                    responseType === "multiple-choice"
                                ) {
                                    counts.multipleChoice += 1;
                                } else {
                                    counts.text += 1;
                                }

                                return counts;
                            },
                            {
                                text: 0,
                                number: 0,
                                yesNo: 0,
                                multipleChoice: 0
                            }
                        );

                    const questionTypeParts = [];

                    if (questionTypeCounts.text > 0) {
                        questionTypeParts.push(
                            `${questionTypeCounts.text} Text`
                        );
                    }

                    if (questionTypeCounts.number > 0) {
                        questionTypeParts.push(
                            `${questionTypeCounts.number} Number`
                        );
                    }

                    if (questionTypeCounts.yesNo > 0) {
                        questionTypeParts.push(
                            `${questionTypeCounts.yesNo} Yes / No`
                        );
                    }

                    if (
                        questionTypeCounts.multipleChoice > 0
                    ) {
                        questionTypeParts.push(
                            `${questionTypeCounts.multipleChoice} Multiple Choice`
                        );
                    }

                    if (questionTypeParts.length > 0) {
                        const questionTypeSummary =
                            document.createElement("p");

                        questionTypeSummary.className =
                            "assessment-template-meta";

                        questionTypeSummary.textContent =
                            questionTypeParts.join(" • ");

                        card.appendChild(
                            questionTypeSummary
                        );
                    }

                    if (template.description) {
                        const description =
                            document.createElement("p");

                        description.className =
                            "assessment-template-description";

                        description.textContent =
                            template.description;

                        card.appendChild(description);
                    }

                    if (template.protocol) {
                        const protocolSection =
                            document.createElement("div");

                        protocolSection.className =
                            "assessment-template-protocol-preview";

                        const protocolToggleButton =
                            document.createElement("button");

                        protocolToggleButton.type = "button";
                        protocolToggleButton.className =
                            "secondary-btn";

                        protocolToggleButton.textContent =
                            "View Protocol";

                        const protocolContent =
                            document.createElement("p");

                        protocolContent.className =
                            "assessment-template-description";

                        protocolContent.textContent =
                            template.protocol;

                        protocolContent.hidden = true;

                        protocolToggleButton.addEventListener(
                            "click",
                            () => {
                                const willShow =
                                    protocolContent.hidden;

                                protocolContent.hidden =
                                    !willShow;

                                protocolToggleButton.textContent =
                                    willShow
                                        ? "Hide Protocol"
                                        : "View Protocol";
                            }
                        );

                        protocolSection.appendChild(
                            protocolToggleButton
                        );

                        protocolSection.appendChild(
                            protocolContent
                        );

                        card.appendChild(
                            protocolSection
                        );
                    }
                    const questionsWithInstructions =
                        questions.filter(
                            (question) =>
                                typeof question === "object" &&
                                String(
                                    question?.instructions || ""
                                ).trim()
                        );

                    if (questionsWithInstructions.length > 0) {
                        const instructionsSection =
                            document.createElement("div");

                        instructionsSection.className =
                            "assessment-template-question-instructions-preview";

                        const instructionsToggleButton =
                            document.createElement("button");

                        instructionsToggleButton.type = "button";
                        instructionsToggleButton.className =
                            "secondary-btn";

                        instructionsToggleButton.textContent =
                            "View Question Instructions";

                        const instructionsContent =
                            document.createElement("div");

                        instructionsContent.hidden = true;

                        questionsWithInstructions.forEach(
                            (question) => {
                                const instructionItem =
                                    document.createElement("div");

                                instructionItem.className =
                                    "assessment-template-question-instruction-item";

                                const questionHeading =
                                    document.createElement("strong");

                                questionHeading.textContent =
                                    question.text || "Assessment Question";

                                const instructionText =
                                    document.createElement("p");

                                instructionText.className =
                                    "assessment-template-description";

                                instructionText.textContent =
                                    question.instructions;

                                instructionItem.appendChild(
                                    questionHeading
                                );

                                instructionItem.appendChild(
                                    instructionText
                                );

                                instructionsContent.appendChild(
                                    instructionItem
                                );
                            }
                        );

                        instructionsToggleButton.addEventListener(
                            "click",
                            () => {
                                const willShow =
                                    instructionsContent.hidden;

                                instructionsContent.hidden =
                                    !willShow;

                                instructionsToggleButton.textContent =
                                    willShow
                                        ? "Hide Question Instructions"
                                        : "View Question Instructions";
                            }
                        );

                        instructionsSection.appendChild(
                            instructionsToggleButton
                        );

                        instructionsSection.appendChild(
                            instructionsContent
                        );

                        card.appendChild(
                            instructionsSection
                        );
                    }
                    const actions =
                        document.createElement("div");

                    actions.className =
                        "assessment-template-card-actions";

                    const editButton =
                        document.createElement("button");

                    editButton.type = "button";
                    editButton.className = "secondary-btn";
                    editButton.textContent = "Edit";

                    editButton.addEventListener("click", () => {
                        const categoryInput =
                            document.getElementById(
                                "assessment-template-category"
                            );

                        const versionInput =
                            document.getElementById(
                                "assessment-template-version"
                            );

                        const statusInput =
                            document.getElementById(
                                "assessment-template-status"
                            );

                        const descriptionInput =
                            document.getElementById(
                                "assessment-template-description"
                            );

                        const protocolInput =
                            document.getElementById(
                                "assessment-template-protocol"
                            );

                        const saveButton =
                            document.getElementById(
                                "save-assessment-template-button"
                            );

                        const formHeading =
                            templateFormPanel?.querySelector(
                                ".form-section-heading h3"
                            );

                        if (
                            !templateForm ||
                            !templateFormPanel ||
                            !templateNameInput
                        ) {
                            return;
                        }

                        templateForm.dataset.editingTemplateId =
                            template.id;

                        templateNameInput.value =
                            template.templateName || "";

                        if (categoryInput) {
                            categoryInput.value =
                                template.category || "";
                        }

                        if (versionInput) {
                            versionInput.value =
                                template.version || "1.0";
                        }

                        if (statusInput) {
                            statusInput.value =
                                template.status || "Active";
                        }

                        if (descriptionInput) {
                            descriptionInput.value =
                                template.description || "";
                        }

                        if (protocolInput) {
                            protocolInput.value =
                                template.protocol || "";
                        }

                        if (questionsList) {
                            questionsList.innerHTML = "";

                            const savedQuestions =
                                Array.isArray(template.questions)
                                    ? template.questions
                                    : [];

                            savedQuestions.forEach(
                                (question) => {
                                    const questionRow =
                                        createAssessmentQuestionRow(
                                            question,
                                            {
                                                preserveQuestionId: true
                                            }
                                        );

                                    if (!questionRow) {
                                        return;
                                    }

                                    questionsList.appendChild(
                                        questionRow
                                    );
                                }
                            );

                            updateAssessmentQuestionNumbers();
                        }
                        if (formHeading) {
                            formHeading.textContent =
                                "Edit Assessment Template";
                        }

                        if (saveButton) {
                            saveButton.textContent =
                                "Update Template";

                            saveButton.disabled = false;
                        }

                        templateFormPanel.classList.remove(
                            "hidden"
                        );

                        templateFormPanel.scrollIntoView({
                            block: "start"
                        });
                    });

                    const duplicateTemplateButton =
                        document.createElement("button");

                    duplicateTemplateButton.type = "button";
                    duplicateTemplateButton.className =
                        "secondary-btn";

                    duplicateTemplateButton.textContent =
                        "Duplicate Template";

                    duplicateTemplateButton.addEventListener(
                        "click",
                        () => {
                            /*
                             * Reuse the existing Edit workflow to populate
                             * all template fields and question controls.
                             */
                            editButton.click();

                            if (
                                !templateForm ||
                                !templateFormPanel ||
                                !templateNameInput
                            ) {
                                return;
                            }

                            /*
                             * This is a NEW template, not an update to
                             * the template being copied.
                             */
                            delete templateForm.dataset.editingTemplateId;

                            /*
                             * Do not carry question IDs from the source
                             * template into the new template.
                             * New IDs will be generated when it is saved.
                             */
                            document
                                .querySelectorAll(
                                    ".assessment-template-question-row"
                                )
                                .forEach((questionRow) => {
                                    delete questionRow.dataset.questionId;
                                });

                            /*
                             * Require a new template name rather than
                             * silently creating a similarly named copy.
                             */
                            templateNameInput.value = "";

                            const saveButton =
                                document.getElementById(
                                    "save-assessment-template-button"
                                );

                            const formHeading =
                                templateFormPanel.querySelector(
                                    ".form-section-heading h3"
                                );

                            if (formHeading) {
                                formHeading.textContent =
                                    "Duplicate Assessment Template";
                            }

                            if (saveButton) {
                                saveButton.textContent =
                                    "Save Template";

                                saveButton.disabled = false;
                            }

                            templateFormPanel.classList.remove(
                                "hidden"
                            );

                            templateFormPanel.scrollIntoView({
                                block: "start"
                            });

                            templateNameInput.focus();
                        }
                    );

                    const deleteButton =
                        document.createElement("button");

                    deleteButton.type = "button";
                    deleteButton.className = "secondary-btn";
                    deleteButton.textContent = "Delete";

                    let deleteConfirmationPending = false;
                    let cancelDeleteButton = null;

                    const resetDeleteConfirmation = () => {
                        deleteConfirmationPending = false;

                        deleteButton.textContent = "Delete";
                        deleteButton.disabled = false;

                        cancelDeleteButton?.remove();
                        cancelDeleteButton = null;
                    };

                    deleteButton.addEventListener(
                        "click",
                        async () => {
                            if (!deleteConfirmationPending) {
                                deleteConfirmationPending = true;

                                deleteButton.textContent =
                                    "Confirm Delete";

                                cancelDeleteButton =
                                    document.createElement("button");

                                cancelDeleteButton.type = "button";
                                cancelDeleteButton.className =
                                    "secondary-btn";
                                cancelDeleteButton.textContent =
                                    "Cancel";

                                cancelDeleteButton.addEventListener(
                                    "click",
                                    () => {
                                        resetDeleteConfirmation();
                                    }
                                );

                                actions.appendChild(
                                    cancelDeleteButton
                                );

                                deleteButton.focus();

                                return;
                            }

                            deleteButton.disabled = true;

                            document
                                .querySelectorAll(
                                    ".assessment-template-question-validation"
                                )
                                .forEach((message) => {
                                    message.remove();
                                });

                            try {
                                const result =
                                    await window.busyBodyz.deleteAssessmentTemplate(
                                        template.id
                                    );

                                if (!result.success) {
                                    resetDeleteConfirmation();

                                    const validationMessage =
                                        addAssessmentTemplateValidationMessage(
                                            templateForm || templatesList,
                                            result.error ||
                                            "Unable to delete the assessment template."
                                        );

                                    validationMessage?.scrollIntoView({
                                        block: "center"
                                    });

                                    return;
                                }

                                if (
                                    templateForm?.dataset.editingTemplateId ===
                                    template.id
                                ) {
                                    templateForm.reset();

                                    if (questionsList) {
                                        questionsList.innerHTML = "";
                                    }

                                    delete templateForm.dataset.editingTemplateId;

                                    const saveButton =
                                        document.getElementById(
                                            "save-assessment-template-button"
                                        );

                                    const formHeading =
                                        templateFormPanel?.querySelector(
                                            ".form-section-heading h3"
                                        );

                                    if (formHeading) {
                                        formHeading.textContent =
                                            "New Assessment Template";
                                    }

                                    if (saveButton) {
                                        saveButton.textContent =
                                            "Save Template";

                                        saveButton.disabled = false;
                                    }

                                    templateFormPanel.classList.add(
                                        "hidden"
                                    );
                                }

                                await renderAssessmentTemplates();

                                console.log(
                                    "Assessment template deleted."
                                );
                            } catch (error) {
                                console.error(
                                    "Unable to delete assessment template:",
                                    error
                                );

                                resetDeleteConfirmation();

                                const validationMessage =
                                    addAssessmentTemplateValidationMessage(
                                        templateForm || templatesList,
                                        "An unexpected error occurred while deleting the assessment template."
                                    );

                                validationMessage?.scrollIntoView({
                                    block: "center"
                                });
                            }
                        }
                    );

                    actions.appendChild(editButton);
                    actions.appendChild(duplicateTemplateButton);
                    actions.appendChild(deleteButton);

                    card.appendChild(actions);

                    templatesList.appendChild(card);
                });
            } catch (error) {
                console.error(
                    "Unable to load assessment templates:",
                    error
                );

                templatesList.innerHTML = "";

                const errorState =
                    document.createElement("div");

                errorState.className = "empty-state";

                const heading =
                    document.createElement("h3");

                heading.textContent =
                    "Unable to load assessment templates";

                const message =
                    document.createElement("p");

                message.textContent =
                    "An unexpected error occurred while loading assessment templates.";

                errorState.appendChild(heading);
                errorState.appendChild(message);

                templatesList.appendChild(errorState);
            }
        }
        backButton.addEventListener("click", () => {
            const workspace =
                document.getElementById("workspace");

            workspace.innerHTML =
                getClientAssessmentsPage(client);

            initializeClientAssessmentsPage(client);
        });

        if (
            addTemplateButton &&
            templateFormPanel &&
            templateForm
        ) {
            addTemplateButton.addEventListener("click", () => {
                templateForm.reset();
                if (questionsList) {
                    questionsList.innerHTML = "";
                }
                delete templateForm.dataset.editingTemplateId;

                const saveButton =
                    document.getElementById(
                        "save-assessment-template-button"
                    );

                const formHeading =
                    templateFormPanel.querySelector(
                        ".form-section-heading h3"
                    );

                if (formHeading) {
                    formHeading.textContent =
                        "New Assessment Template";
                }

                if (saveButton) {
                    saveButton.textContent =
                        "Save Template";

                    saveButton.disabled = false;
                }

                templateFormPanel.classList.remove(
                    "hidden"
                );

                if (templateNameInput) {
                    templateNameInput.focus();
                }
            });
        }

        if (
            cancelTemplateButton &&
            templateFormPanel &&
            templateForm
        ) {
            cancelTemplateButton.addEventListener("click", () => {
                templateForm.reset();
                if (questionsList) {
                    questionsList.innerHTML = "";
                }
                templateFormPanel.classList.add(
                    "hidden"
                );
            });
        }
        function createMultipleChoiceOptionsEditor(
            questionRow,
            initialOptions = []
        ) {
            const optionsContainer =
                document.createElement("div");

            optionsContainer.className =
                "assessment-template-multiple-choice-options";

            const optionsList =
                document.createElement("div");

            optionsList.className =
                "assessment-template-multiple-choice-options-list";

            function addOption(optionText = "") {
                const optionRow =
                    document.createElement("div");

                optionRow.className =
                    "assessment-template-multiple-choice-option-row";

                const optionInput =
                    document.createElement("input");

                optionInput.type = "text";
                optionInput.className =
                    "assessment-template-multiple-choice-option-input";

                optionInput.placeholder =
                    "Enter option";

                optionInput.value =
                    String(optionText || "");

                const removeOptionButton =
                    document.createElement("button");

                removeOptionButton.type = "button";
                removeOptionButton.className =
                    "secondary-btn";

                removeOptionButton.textContent =
                    "Remove";

                removeOptionButton.addEventListener(
                    "click",
                    () => {
                        optionRow.remove();
                    }
                );

                optionRow.appendChild(optionInput);
                optionRow.appendChild(removeOptionButton);

                optionsList.appendChild(optionRow);

                if (!optionText) {
                    optionInput.focus();

                    optionInput.scrollIntoView({
                        block: "center",
                        behavior: "smooth"
                    });
                }
            }

            const addOptionButton =
                document.createElement("button");

            addOptionButton.type = "button";
            addOptionButton.className =
                "secondary-btn";

            addOptionButton.textContent =
                "+ Add Option";

            addOptionButton.addEventListener(
                "click",
                () => {
                    addOption();
                }
            );

            initialOptions.forEach((option) => {
                addOption(option);
            });

            optionsContainer.appendChild(optionsList);
            optionsContainer.appendChild(addOptionButton);

            questionRow.appendChild(optionsContainer);

            return {
                optionsContainer,
                addOption
            };
        }
        function updateAssessmentQuestionNumbers() {
            if (!questionsList) {
                return;
            }

            const questionRows =
                Array.from(
                    questionsList.querySelectorAll(
                        ".assessment-template-question-row"
                    )
                );

            questionRows.forEach(
                (questionRow, index) => {
                    const questionLabel =
                        questionRow.querySelector(
                            ".assessment-template-question-label"
                        );

                    if (!questionLabel) {
                        return;
                    }

                    const labelTextNode =
                        Array.from(
                            questionLabel.childNodes
                        ).find(
                            (node) =>
                                node.nodeType === 3
                        );

                    const labelText =
                        `Question ${index + 1} `;

                    if (labelTextNode) {
                        labelTextNode.nodeValue =
                            labelText;
                    } else {
                        questionLabel.insertBefore(
                            document.createTextNode(
                                labelText
                            ),
                            questionLabel.firstChild
                        );
                    }
                }
            );
        }
        function createAssessmentResponseTypeSelect(
            initialResponseType = "text"
        ) {
            const responseTypeSelect =
                document.createElement("select");

            responseTypeSelect.className =
                "assessment-template-question-response-type";

            const responseTypes = [
                {
                    value: "text",
                    label: "Text"
                },
                {
                    value: "number",
                    label: "Number"
                },
                {
                    value: "yes-no",
                    label: "Yes / No"
                },
                {
                    value: "multiple-choice",
                    label: "Multiple Choice"
                }
            ];

            responseTypes.forEach((responseType) => {
                const option =
                    document.createElement("option");

                option.value =
                    responseType.value;

                option.textContent =
                    responseType.label;

                responseTypeSelect.appendChild(
                    option
                );
            });

            responseTypeSelect.value =
                initialResponseType || "text";

            return responseTypeSelect;
        }
        function addAssessmentQuestionActionButtons({
            questionRow,
            questionInput,
            instructionsInput,
            responseTypeSelect,
            requiredCheckbox
        }) {
            const moveUpButton =
                document.createElement("button");

            moveUpButton.type = "button";
            moveUpButton.className =
                "secondary-btn";
            moveUpButton.textContent =
                "Move Up";

            moveUpButton.addEventListener(
                "click",
                () => {
                    const previousRow =
                        questionRow.previousElementSibling;

                    if (!previousRow) {
                        return;
                    }

                    questionsList.insertBefore(
                        questionRow,
                        previousRow
                    );

                    updateAssessmentQuestionNumbers();
                }
            );

            const moveDownButton =
                document.createElement("button");

            moveDownButton.type = "button";
            moveDownButton.className =
                "secondary-btn";
            moveDownButton.textContent =
                "Move Down";

            moveDownButton.addEventListener(
                "click",
                () => {
                    const nextRow =
                        questionRow.nextElementSibling;

                    if (!nextRow) {
                        return;
                    }

                    questionsList.insertBefore(
                        nextRow,
                        questionRow
                    );

                    updateAssessmentQuestionNumbers();
                }
            );

            const duplicateQuestionButton =
                document.createElement("button");

            duplicateQuestionButton.type =
                "button";

            duplicateQuestionButton.className =
                "secondary-btn";

            duplicateQuestionButton.textContent =
                "Duplicate Question";

            duplicateQuestionButton.addEventListener(
                "click",
                () => {
                    const optionValues =
                        Array.from(
                            questionRow.querySelectorAll(
                                ".assessment-template-multiple-choice-option-input"
                            )
                        ).map(
                            (optionInput) =>
                                optionInput.value
                        );

                    const duplicateQuestion = {
                        text: questionInput.value,
                        instructions:
                            instructionsInput?.value || "",
                        responseType:
                            responseTypeSelect.value,
                        required:
                            requiredCheckbox.checked,
                        options: optionValues
                    };

                    const duplicateRow =
                        createAssessmentQuestionRow(
                            duplicateQuestion
                        );

                    if (!duplicateRow) {
                        return;
                    }

                    questionsList.insertBefore(
                        duplicateRow,
                        questionRow.nextElementSibling
                    );

                    updateAssessmentQuestionNumbers();

                    duplicateRow
                        .querySelector(
                            ".assessment-template-question-input"
                        )
                        ?.focus();
                }
            );

            const removeQuestionButton =
                document.createElement("button");

            removeQuestionButton.type = "button";
            removeQuestionButton.className =
                "secondary-btn";
            removeQuestionButton.textContent =
                "Remove Question";

            removeQuestionButton.addEventListener(
                "click",
                () => {
                    questionRow.remove();

                    updateAssessmentQuestionNumbers();
                }
            );

            questionRow.appendChild(
                moveUpButton
            );

            questionRow.appendChild(
                moveDownButton
            );

            questionRow.appendChild(
                duplicateQuestionButton
            );

            questionRow.appendChild(
                removeQuestionButton
            );
        }
        function createAssessmentRequiredControl(
            isRequired = false
        ) {
            const requiredLabel =
                document.createElement("label");

            const requiredCheckbox =
                document.createElement("input");

            requiredCheckbox.type = "checkbox";
            requiredCheckbox.className =
                "assessment-template-question-required";

            requiredCheckbox.checked =
                Boolean(isRequired);

            requiredLabel.appendChild(
                requiredCheckbox
            );

            requiredLabel.appendChild(
                document.createTextNode(" Required")
            );

            return {
                requiredLabel,
                requiredCheckbox
            };
        }
        function createAssessmentQuestionTextControl(
            initialText = ""
        ) {
            const questionLabel =
                document.createElement("label");

            questionLabel.className =
                "assessment-template-question-label";

            questionLabel.appendChild(
                document.createTextNode("Question ")
            );

            const questionInput =
                document.createElement("input");

            questionInput.type = "text";
            questionInput.className =
                "assessment-template-question-input";

            questionInput.placeholder =
                "Enter assessment question";

            questionInput.value =
                String(initialText || "");

            questionLabel.appendChild(
                questionInput
            );

            return {
                questionLabel,
                questionInput
            };
        }
        function createAssessmentQuestionInstructionsControl(
            initialInstructions = ""
        ) {
            const instructionsLabel =
                document.createElement("label");

            instructionsLabel.textContent =
                "Coach Instructions / Testing Notes";

            const instructionsInput =
                document.createElement("textarea");

            instructionsInput.className =
                "assessment-template-question-instructions";

            instructionsInput.rows = 3;

            instructionsInput.placeholder =
                "Optional setup, positioning, cues, scoring, safety notes, or testing instructions.";

            instructionsInput.value =
                String(initialInstructions || "");

            instructionsLabel.appendChild(
                instructionsInput
            );

            return {
                instructionsLabel,
                instructionsInput
            };
        }
        function createAssessmentResponseTypeControl(
            initialResponseType = "text"
        ) {
            const responseTypeLabel =
                document.createElement("label");

            responseTypeLabel.textContent =
                "Response Type";

            const responseTypeSelect =
                createAssessmentResponseTypeSelect(
                    initialResponseType
                );

            responseTypeLabel.appendChild(
                responseTypeSelect
            );

            return {
                responseTypeLabel,
                responseTypeSelect
            };
        }
        function initializeMultipleChoiceVisibility({
            responseTypeSelect,
            optionsContainer,
            addOption
        }) {
            const updateVisibility = () => {
                const isMultipleChoice =
                    responseTypeSelect.value ===
                    "multiple-choice";

                optionsContainer.classList.toggle(
                    "hidden",
                    !isMultipleChoice
                );

                if (
                    isMultipleChoice &&
                    !optionsContainer.querySelector(
                        ".assessment-template-multiple-choice-option-input"
                    )
                ) {
                    addOption();
                }
            };

            responseTypeSelect.addEventListener(
                "change",
                updateVisibility
            );

            updateVisibility();
        }
        function initializeAssessmentMultipleChoiceEditor({
            questionRow,
            responseTypeSelect,
            question
        }) {
            const initialOptions =
                typeof question === "object" &&
                    question &&
                    Array.isArray(question.options)
                    ? question.options
                    : [];

            const {
                optionsContainer,
                addOption
            } = createMultipleChoiceOptionsEditor(
                questionRow,
                initialOptions
            );

            initializeMultipleChoiceVisibility({
                responseTypeSelect,
                optionsContainer,
                addOption
            });
        }
        function assignAssessmentQuestionId(
            questionRow,
            question,
            preserveQuestionId = false
        ) {
            if (
                preserveQuestionId &&
                typeof question === "object" &&
                question?.id
            ) {
                questionRow.dataset.questionId =
                    String(question.id);

                return;
            }

            questionRow.dataset.questionId =
                `assessment-question-${Date.now()}-${Math.random()
                    .toString(36)
                    .slice(2, 8)}`;
        }

        function createAssessmentQuestionRow(
            question = null,
            {
                preserveQuestionId = false
            } = {}
        ) {
            if (!questionsList) {
                return null;
            }

            const questionRow =
                document.createElement("div");

            questionRow.className =
                "assessment-template-question-row";

            assignAssessmentQuestionId(
                questionRow,
                question,
                preserveQuestionId
            );

            const questionText =
                typeof question === "string"
                    ? question
                    : String(
                        question?.text || ""
                    );

            const {
                questionLabel,
                questionInput
            } = createAssessmentQuestionTextControl(
                questionText
            );
            questionRow.appendChild(
                questionLabel
            );

            const questionInstructions =
                typeof question === "object" &&
                    question
                    ? question.instructions || ""
                    : "";

            const {
                instructionsLabel,
                instructionsInput
            } = createAssessmentQuestionInstructionsControl(
                questionInstructions
            );

            questionRow.appendChild(
                instructionsLabel
            );

            const initialResponseType =
                typeof question === "object" &&
                    question
                    ? question.responseType || "text"
                    : "text";

            const {
                responseTypeLabel,
                responseTypeSelect
            } = createAssessmentResponseTypeControl(
                initialResponseType
            );

            questionRow.appendChild(
                responseTypeLabel
            );
            const {
                requiredLabel,
                requiredCheckbox
            } = createAssessmentRequiredControl(
                typeof question === "object" &&
                    question
                    ? Boolean(question.required)
                    : false
            );

            questionRow.appendChild(
                requiredLabel
            );

            addAssessmentQuestionActionButtons({
                questionRow,
                questionInput,
                instructionsInput,
                responseTypeSelect,
                requiredCheckbox
            });

            initializeAssessmentMultipleChoiceEditor({
                questionRow,
                responseTypeSelect,
                question
            });
            return questionRow;
        }

        if (
            addQuestionButton &&
            questionsList
        ) {
            addQuestionButton.addEventListener(
                "click",
                () => {
                    const questionRow =
                        createAssessmentQuestionRow();

                    if (!questionRow) {
                        return;
                    }

                    questionsList.appendChild(
                        questionRow
                    );

                    updateAssessmentQuestionNumbers();

                    const newQuestionInput =
                        questionRow.querySelector(
                            ".assessment-template-question-input"
                        );

                    if (newQuestionInput) {
                        newQuestionInput.focus();

                        newQuestionInput.scrollIntoView({
                            block: "center",
                            behavior: "smooth"
                        });
                    }
                }
            );
        }

        function addAssessmentTemplateValidationMessage(
            container,
            message,
            focusTarget = ""
        ) {
            if (!container) {
                return null;
            }

            const validationMessage =
                document.createElement("p");

            validationMessage.className =
                "assessment-template-question-validation";

            validationMessage.textContent =
                message;

            if (focusTarget) {
                validationMessage.dataset.focusTarget =
                    focusTarget;
            }

            container.appendChild(
                validationMessage
            );

            return validationMessage;
        }

        if (templateForm) {
            templateForm.addEventListener(
                "submit",
                async (event) => {
                    event.preventDefault();

                    const templateName = document
                        .getElementById("assessment-template-name")
                        .value
                        .trim();

                    const category = document
                        .getElementById("assessment-template-category")
                        .value
                        .trim();

                    const version = document
                        .getElementById("assessment-template-version")
                        .value
                        .trim();

                    const status = document
                        .getElementById("assessment-template-status")
                        .value
                        .trim();

                    const description = document
                        .getElementById("assessment-template-description")
                        .value
                        .trim();

                    const protocol = document
                        .getElementById("assessment-template-protocol")
                        .value
                        .trim();

                    document
                        .querySelectorAll(
                            ".assessment-template-question-validation"
                        )
                        .forEach((message) => {
                            message.remove();
                        });

                    const editingTemplateId =
                        templateForm.dataset.editingTemplateId || "";

                    const templateNameInput =
                        document.getElementById(
                            "assessment-template-name"
                        );

                    const templatesResult =
                        await window.busyBodyz.getAssessmentTemplates();

                    if (
                        templatesResult?.success &&
                        Array.isArray(templatesResult.templates)
                    ) {
                        const normalizedTemplateName =
                            templateName.toLowerCase();

                        const duplicateTemplate =
                            templatesResult.templates.some(
                                (template) =>
                                    template.id !==
                                    editingTemplateId &&
                                    String(
                                        template?.templateName || ""
                                    )
                                        .trim()
                                        .toLowerCase() ===
                                    normalizedTemplateName
                            );

                        if (duplicateTemplate) {
                            const templateNameContainer =
                                templateNameInput?.parentElement ||
                                templateForm;

                            const validationMessage =
                                addAssessmentTemplateValidationMessage(
                                    templateNameContainer,
                                    "An assessment template with this name already exists."
                                );

                            validationMessage?.scrollIntoView({
                                block: "center"
                            });

                            templateNameInput?.focus();
                            templateNameInput?.select();

                            return;
                        }
                    }

                    const questionRows = Array.from(
                        document.querySelectorAll(
                            ".assessment-template-question-row"
                        )
                    );

                    if (questionRows.length === 0) {
                        const validationMessage =
                            addAssessmentTemplateValidationMessage(
                                questionsList,
                                "Add at least one assessment question before saving the template."
                            );

                        validationMessage?.scrollIntoView({
                            block: "center"
                        });

                        addQuestionButton?.focus();

                        return;
                    }

                    let hasInvalidAssessmentQuestion = false;

                    const normalizedQuestionTexts =
                        new Set();

                    const questions = questionRows
                        .map((row, index) => {
                            const input =
                                row.querySelector(
                                    ".assessment-template-question-input"
                                );

                            const text =
                                input?.value.trim() || "";

                            if (!text) {
                                hasInvalidAssessmentQuestion = true;

                                addAssessmentTemplateValidationMessage(
                                    row,
                                    "Question text is required.",
                                    "question"
                                );

                                return null;
                            }

                            const normalizedQuestionText =
                                text.toLowerCase();

                            if (
                                normalizedQuestionTexts.has(
                                    normalizedQuestionText
                                )
                            ) {
                                hasInvalidAssessmentQuestion = true;

                                addAssessmentTemplateValidationMessage(
                                    row,
                                    "Question text must be unique.",
                                    "question"
                                );

                                return null;
                            }

                            normalizedQuestionTexts.add(
                                normalizedQuestionText
                            );

                            const instructionsInput =
                                row.querySelector(
                                    ".assessment-template-question-instructions"
                                );

                            const responseTypeSelect =
                                row.querySelector(
                                    ".assessment-template-question-response-type"
                                );

                            const requiredCheckbox =
                                row.querySelector(
                                    ".assessment-template-question-required"
                                );

                            const instructions =
                                instructionsInput?.value.trim() || "";

                            const responseType =
                                responseTypeSelect?.value || "text";

                            const options =
                                responseType === "multiple-choice"
                                    ? Array.from(
                                        row.querySelectorAll(
                                            ".assessment-template-multiple-choice-option-input"
                                        )
                                    )
                                        .map((optionInput) =>
                                            optionInput.value.trim()
                                        )
                                        .filter(Boolean)
                                    : [];

                            if (
                                responseType === "multiple-choice" &&
                                options.length < 2
                            ) {
                                hasInvalidAssessmentQuestion = true;

                                addAssessmentTemplateValidationMessage(
                                    row,
                                    "Add at least two Multiple Choice options.",
                                    "option"
                                );

                                return null;
                            }

                            if (responseType === "multiple-choice") {
                                const optionInputs =
                                    Array.from(
                                        row.querySelectorAll(
                                            ".assessment-template-multiple-choice-option-input"
                                        )
                                    );

                                const normalizedOptionValues =
                                    optionInputs.map(
                                        (optionInput) =>
                                            optionInput.value
                                                .trim()
                                                .toLowerCase()
                                    );

                                const duplicateOptionIndex =
                                    normalizedOptionValues.findIndex(
                                        (optionValue, index) =>
                                            optionValue &&
                                            normalizedOptionValues.indexOf(
                                                optionValue
                                            ) !== index
                                    );

                                if (duplicateOptionIndex !== -1) {
                                    hasInvalidAssessmentQuestion = true;

                                    row.dataset.invalidOptionIndex =
                                        String(duplicateOptionIndex);

                                    addAssessmentTemplateValidationMessage(
                                        row,
                                        "Multiple Choice options must be unique.",
                                        "duplicate-option"
                                    );

                                    return null;
                                }

                                delete row.dataset.invalidOptionIndex;
                            }

                            return {
                                id:
                                    row.dataset.questionId ||
                                    `assessment-question-${Date.now()}-${index}`,
                                text,
                                instructions,
                                responseType,
                                required:
                                    requiredCheckbox?.checked || false,
                                options,
                                order: index
                            };
                        })
                        .filter(Boolean);

                    if (hasInvalidAssessmentQuestion) {
                        const firstValidationMessage =
                            document.querySelector(
                                ".assessment-template-question-validation"
                            );

                        const firstInvalidQuestion =
                            firstValidationMessage?.closest(
                                ".assessment-template-question-row"
                            );

                        firstInvalidQuestion?.scrollIntoView({
                            block: "center"
                        });

                        const focusTarget =
                            firstValidationMessage?.dataset.focusTarget;

                        if (
                            focusTarget === "question" &&
                            firstInvalidQuestion
                        ) {
                            firstInvalidQuestion
                                .querySelector(
                                    ".assessment-template-question-input"
                                )
                                ?.focus();
                        }

                        if (
                            focusTarget === "option" &&
                            firstInvalidQuestion
                        ) {
                            firstInvalidQuestion
                                .querySelector(
                                    ".assessment-template-multiple-choice-option-input"
                                )
                                ?.focus();
                        }
                        if (
                            focusTarget === "duplicate-option" &&
                            firstInvalidQuestion
                        ) {
                            const optionInputs =
                                Array.from(
                                    firstInvalidQuestion.querySelectorAll(
                                        ".assessment-template-multiple-choice-option-input"
                                    )
                                );

                            const invalidOptionIndex =
                                Number(
                                    firstInvalidQuestion.dataset
                                        .invalidOptionIndex
                                );

                            optionInputs[
                                invalidOptionIndex
                            ]?.focus();
                        }
                        return;
                    }

                    try {
                        let result;

                        if (editingTemplateId) {
                            result =
                                await window.busyBodyz.updateAssessmentTemplate({
                                    id: editingTemplateId,
                                    templateName,
                                    category,
                                    version,
                                    status,
                                    description,
                                    protocol,
                                    questions
                                });
                        } else {
                            result =
                                await window.busyBodyz.saveAssessmentTemplate({
                                    templateName,
                                    category,
                                    version,
                                    status,
                                    description,
                                    protocol,
                                    questions
                                });
                        }

                        if (!result.success) {
                            if (
                                result.code ===
                                "DUPLICATE_TEMPLATE_NAME"
                            ) {
                                const templateNameInput =
                                    document.getElementById(
                                        "assessment-template-name"
                                    );

                                const validationContainer =
                                    templateNameInput?.parentElement ||
                                    templateForm;

                                const validationMessage =
                                    addAssessmentTemplateValidationMessage(
                                        validationContainer,
                                        result.error ||
                                        "Template name must be unique."
                                    );

                                validationMessage?.scrollIntoView({
                                    block: "center"
                                });

                                templateNameInput?.focus();
                                templateNameInput?.select();

                                return;
                            }

                            const validationMessage =
                                addAssessmentTemplateValidationMessage(
                                    templateForm,
                                    result.error ||
                                    (
                                        editingTemplateId
                                            ? "Unable to update the assessment template."
                                            : "Unable to save the assessment template."
                                    )
                                );

                            validationMessage?.scrollIntoView({
                                block: "center"
                            });

                            return;
                        }

                        templateForm.reset();

                        if (questionsList) {
                            questionsList.innerHTML = "";
                        }

                        delete templateForm.dataset.editingTemplateId;

                        const saveButton =
                            document.getElementById(
                                "save-assessment-template-button"
                            );

                        const formHeading =
                            templateFormPanel?.querySelector(
                                ".form-section-heading h3"
                            );

                        if (formHeading) {
                            formHeading.textContent =
                                "New Assessment Template";
                        }

                        if (saveButton) {
                            saveButton.textContent =
                                "Save Template";

                            saveButton.disabled = false;
                        }

                        templateFormPanel.classList.add(
                            "hidden"
                        );

                        await renderAssessmentTemplates();

                        console.log(
                            editingTemplateId
                                ? "Assessment template updated."
                                : "Assessment template saved."
                        );
                    } catch (error) {
                        console.error(
                            editingTemplateId
                                ? "Unable to update assessment template:"
                                : "Unable to save assessment template:",
                            error
                        );

                        const validationMessage =
                            addAssessmentTemplateValidationMessage(
                                templateForm,
                                editingTemplateId
                                    ? "An unexpected error occurred while updating the assessment template."
                                    : "An unexpected error occurred while saving the assessment template."
                            );

                        validationMessage?.scrollIntoView({
                            block: "center"
                        });
                    }
                }
            );
        }
        await renderAssessmentTemplates();
    }
    if (personalInformationButton) {
        personalInformationButton.addEventListener("click", () => {
            const workspace =
                document.getElementById("workspace");

            workspace.innerHTML =
                getClientPersonalInformationPage(client);

            initializeClientPersonalInformationPage(client);
        });
    }

    if (programsButton) {
        programsButton.addEventListener("click", () => {
            const workspace =
                document.getElementById("workspace");

            workspace.innerHTML =
                getClientProgramsPage(client);

            initializeClientProgramsPage(client);
        });
    }

    if (assessmentsButton) {
        assessmentsButton.addEventListener("click", () => {
            const workspace =
                document.getElementById("workspace");

            workspace.innerHTML =
                getClientAssessmentsPage(client);

            initializeClientAssessmentsPage(client);
        });
    }
}

document.querySelectorAll(".sidebar button").forEach((button) => {
    button.addEventListener("click", () => {
        loadPage(button.dataset.page);
    });
});

initializePageSearch(document.querySelector('.page-search'), pageMeta, loadPage);
window.busyBodyz.getProfileMode().then(mode => {
    document.getElementById('profile-indicator').textContent = mode + ' profile';
    document.title = 'BusyBodyzOffice — ' + mode + ' profile';
}).catch(() => {
    document.getElementById('profile-indicator').textContent = 'Profile unavailable';
});
loadPage("dashboard", false);
