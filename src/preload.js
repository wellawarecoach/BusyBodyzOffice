const {
    contextBridge,
    ipcRenderer
} = require("electron");

contextBridge.exposeInMainWorld("busyBodyz", {
    queueTestProfileReset: () => ipcRenderer.invoke('bb30-reset-test-profile'),
    getProfileMode: () => ipcRenderer.invoke('bb29-profile-mode'),
    getBackupSettings: () => ipcRenderer.invoke('bb28-settings'),
    setBackupFrequency: frequency => ipcRenderer.invoke('bb28-backup-frequency', frequency),
    createProfileBackup: () => ipcRenderer.invoke('bb28-backup-now'),
    chooseBackupFolder: () => ipcRenderer.invoke('bb28-choose-backup-folder'),
    openBackupFolder: () => ipcRenderer.invoke('bb28-open-backup-folder'),
    queueProfileRestore: () => ipcRenderer.invoke('bb28-restore-backup'),
    getCommunications: filters => ipcRenderer.invoke('bb27-communications', filters),
    logReminder: data => ipcRenderer.invoke('bb27-log-reminder', data),
    copyReminder: data => ipcRenderer.invoke('bb27-copy-reminder', data),
    getBusinessReport: filters => ipcRenderer.invoke('bb26-business-report', filters),
    exportBusinessReport: filters => ipcRenderer.invoke('bb26-export-business-report', filters),
    linkPackagePayment: data => ipcRenderer.invoke('bb25-link-package-payment', data),
    listFinances: () => ipcRenderer.invoke('bb25-list'),
    generateBillingDrafts: data => ipcRenderer.invoke('bb25-generate', data),
    voidInvoice: data => ipcRenderer.invoke('bb25-void', data),
    adjustInvoicePayment: data => ipcRenderer.invoke('bb25-adjust-payment', data),
    getSessionHistory: id => ipcRenderer.invoke('bb24-history',id),
    saveAttendance: d => ipcRenderer.invoke('bb24-attendance',d),
    listAppointments: () => ipcRenderer.invoke('bb23-list'),
    saveAppointment: d => ipcRenderer.invoke('bb23-save',d),
    deleteAppointment: id => ipcRenderer.invoke('bb23-delete',id),
    restoreInvoiceFocus: () => ipcRenderer.invoke("bb21-restore-focus"),
    listInvoices: () => ipcRenderer.invoke('bb21-list'),
    saveInvoice: d => ipcRenderer.invoke('bb21-save',d),
    recordInvoicePayment: d => ipcRenderer.invoke('bb21-payment',d),
    exportInvoice: id => ipcRenderer.invoke('bb21-pdf',id),
    appName: "BusyBodyzOffice",
    version: "0.3",
    deleteService: data => ipcRenderer.invoke("bb22-delete-service", data),
    deleteClientService: data => ipcRenderer.invoke("bb22-delete-assignment", data),
    getServiceCatalogue: () => ipcRenderer.invoke("bb20-list"),
    saveService: (data) => ipcRenderer.invoke("bb20-save", data),
    getClientServices: (id) => ipcRenderer.invoke("bb20-client-list", id),
    saveClientService: (data) => ipcRenderer.invoke("bb20-assign", data),

    chooseInvoiceFolder: () =>
        ipcRenderer.invoke("choose-invoice-folder"),

    getInvoiceFolder: () =>
        ipcRenderer.invoke("get-invoice-folder"),

    createClientInvoiceFolder: (clientName) =>
        ipcRenderer.invoke(
            "create-client-invoice-folder",
            clientName
        ),

    getClients: () =>
        ipcRenderer.invoke("get-clients"),

    saveClient: (clientData) =>
        ipcRenderer.invoke(
            "save-client",
            clientData
        ),

    updateClient: (clientData) =>
        ipcRenderer.invoke(
            "update-client",
            clientData
        ),

    addClientProgram: (payload) =>
        ipcRenderer.invoke(
            "add-client-program",
            payload
        ),

    deleteClientProgram: (payload) =>
        ipcRenderer.invoke(
            "delete-client-program",
            payload
        ),

    updateClientProgram: (payload) =>
        ipcRenderer.invoke(
            "update-client-program",
            payload
        ),

    saveAssessmentTemplate: (templateData) =>
        ipcRenderer.invoke(
            "save-assessment-template",
            templateData
        ),

    getAssessmentTemplates: () =>
        ipcRenderer.invoke(
            "get-assessment-templates"
        ),

    updateAssessmentTemplate: (templateData) =>
        ipcRenderer.invoke(
            "update-assessment-template",
            templateData
        ),
    deleteAssessmentTemplate: (templateId) =>
        ipcRenderer.invoke(
            "delete-assessment-template",
            templateId
        ),

    saveClientAssessment: (payload) =>
        ipcRenderer.invoke(
            "save-client-assessment",
            payload
        ),
    linkClientAssessments: (payload) =>
        ipcRenderer.invoke(
            "link-client-assessments",
            payload
        ),
    exportAssessmentReportPdf: (payload) =>
        ipcRenderer.invoke(
            "export-assessment-report-pdf",
            payload
        ),

    openClientAssessmentFolder: (clientName) =>
        ipcRenderer.invoke(
            "open-client-assessment-folder",
            clientName
        ),
    // Batch 17C — Retrieve saved assessment reports.

    getClientAssessmentReports: (clientName) =>
        ipcRenderer.invoke(
            "get-client-assessment-reports",
            clientName
        ),
    // Batch 17C.5 — Open a saved assessment PDF.

    openClientAssessmentReport: (payload) =>
        ipcRenderer.invoke(
            "open-client-assessment-report",
            payload
        ),
    // Batch 18A.2 — Rename a saved assessment PDF.

    renameClientAssessmentReport: (payload) =>
        ipcRenderer.invoke(
            "rename-client-assessment-report",
            payload
        ),
    // Batch 18B.2 — Move saved assessment PDF to Recycle Bin.

    deleteClientAssessmentReport: (payload) =>
        ipcRenderer.invoke(
            "delete-client-assessment-report",
            payload
        ),
});