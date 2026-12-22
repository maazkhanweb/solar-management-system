import api from "./api";

const solarInstallationService = {
    getConfig: async () => {
        const response = await api.get("/solar-installation/config");
        return response.data;
    },

    calculate: async (payload) => {
        const response = await api.post("/solar-installation/calculate", payload);
        return response.data;
    },

    getRequests: async (params = {}) => {
        const response = await api.get("/solar-installation/requests", { params });
        return response.data;
    },

    getRequest: async (id) => {
        const response = await api.get(`/solar-installation/requests/${id}`);
        return response.data;
    },

    saveRequest: async (payload) => {
        const response = await api.post("/solar-installation/requests", payload);
        return response.data;
    },

    updateRequest: async (id, payload) => {
        const response = await api.put(`/solar-installation/requests/${id}`, payload);
        return response.data;
    },

    deleteRequest: async (id) => {
        const response = await api.delete(`/solar-installation/requests/${id}`);
        return response.data;
    },

    downloadPdf: async (id) => {
        const response = await api.get(`/solar-installation/requests/${id}/pdf`, {
            responseType: "blob",
        });
        const blob = new Blob([response.data], { type: "application/pdf" });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `solar-installation-estimate-${id}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
    },

    // Admin / Management catalogue endpoints
    getCatalog: async (category = "") => {
        const params = category ? { category } : {};
        const response = await api.get("/solar-installation/catalog", { params });
        return response.data;
    },

    createCatalogItem: async (payload) => {
        const response = await api.post("/solar-installation/catalog", payload);
        return response.data;
    },

    updateCatalogItem: async (id, payload) => {
        const response = await api.put(`/solar-installation/catalog/${id}`, payload);
        return response.data;
    },

    deleteCatalogItem: async (id) => {
        const response = await api.delete(`/solar-installation/catalog/${id}`);
        return response.data;
    },

    updateSettings: async (settings) => {
        const response = await api.put("/solar-installation/settings", { settings });
        return response.data;
    },
};

export default solarInstallationService;
