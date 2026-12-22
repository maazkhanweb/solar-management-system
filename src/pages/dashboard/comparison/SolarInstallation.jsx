import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    RiAddLine,
    RiArrowLeftLine,
    RiArrowRightLine,
    RiBattery2ChargeLine,
    RiCalculatorLine,
    RiCheckLine,
    RiCloseLine,
    RiDeleteBinLine,
    RiDownloadLine,
    RiEditLine,
    RiErrorWarningLine,
    RiFileList3Line,
    RiFlashlightLine,
    RiLoader4Line,
    RiSaveLine,
    RiSettings3Line,
    RiSunLine,
    RiUserLine,
} from "react-icons/ri";

import solarInstallationService from "../../../services/solarInstallationService";
import "./SolarInstallation.css";

const STANDARD_APPLIANCES = [
    { name: "Ceiling Fan", watts: 80, hours: 10, essential: true },
    { name: "LED Bulb", watts: 12, hours: 6, essential: true },
    { name: "Tube Light", watts: 40, hours: 6, essential: true },
    { name: "Air Conditioner", watts: 1500, hours: 8, essential: false },
    { name: "Refrigerator", watts: 250, hours: 24, essential: true },
    { name: "Deep Freezer", watts: 300, hours: 24, essential: false },
    { name: "Television", watts: 100, hours: 5, essential: true },
    { name: "Washing Machine", watts: 500, hours: 2, essential: false },
    { name: "Water Pump", watts: 750, hours: 2, essential: false },
    { name: "Computer", watts: 250, hours: 6, essential: true },
    { name: "Laptop", watts: 65, hours: 6, essential: true },
    { name: "Iron", watts: 1200, hours: 1, essential: false },
    { name: "Microwave", watts: 1200, hours: 0.5, essential: false },
    { name: "Water Dispenser", watts: 500, hours: 6, essential: false },
    { name: "Other", watts: 100, hours: 4, essential: false },
];

const PAKISTAN_CITIES = [
    "Peshawar",
    "Islamabad",
    "Rawalpindi",
    "Lahore",
    "Faisalabad",
    "Multan",
    "Karachi",
    "Quetta",
    "Hyderabad",
    "Sialkot",
    "Gujranwala",
    "Abbottabad",
    "Mardan",
    "Swat",
    "Bahawalpur",
    "Sukkur",
    "Sargodha",
    "Kohat",
    "Bannu",
    "Dera Ismail Khan",
];

const getCurrentUser = () => {
    try {
        const raw = localStorage.getItem("user") || sessionStorage.getItem("user");
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

const isManagementRole = (user) => {
    const role = String(user?.role || "").toLowerCase();
    return ["administrator", "admin", "manager"].includes(role);
};

const formatPKR = (value) => {
    if (value === null || value === undefined || value === "") {
        return "Price not configured";
    }
    const num = Number(value);
    if (!Number.isFinite(num)) return "Price not configured";
    return `PKR ${num.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
};

const formatNum = (value, decimals = 0) => {
    const num = Number(value);
    if (!Number.isFinite(num)) return "—";
    return num.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    });
};

const createEmptyAppliance = () => ({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    preset: "Ceiling Fan",
    appliance_name: "Ceiling Fan",
    quantity: 1,
    watts: 80,
    daily_hours: 8,
    is_essential: true,
});

function SolarInstallation() {
    const navigate = useNavigate();
    const user = useMemo(() => getCurrentUser(), []);
    const isAdmin = useMemo(() => isManagementRole(user), [user]);

    const [activeTab, setActiveTab] = useState("calculator"); // calculator | history | catalog
    const [step, setStep] = useState(1);

    const [config, setConfig] = useState({ settings: {}, settings_meta: [], catalog: {} });
    const [loadingConfig, setLoadingConfig] = useState(false);

    // Form state
    const [editingRequestId, setEditingRequestId] = useState(null);
    const [loadingEditId, setLoadingEditId] = useState(null);
    const [inputsDirty, setInputsDirty] = useState(false);
    const [form, setForm] = useState({
        customer_name: user?.name || "",
        city: "Peshawar",
        roof_area_sqft: "",
        monthly_units: "",
        average_monthly_bill: "",
        usage_pattern: "both",
        battery_backup_required: false,
        backup_hours: 4,
        battery_voltage: 48,
        notes: "",
    });
    const [appliances, setAppliances] = useState([
        { id: "init-1", preset: "Ceiling Fan", appliance_name: "Ceiling Fan", quantity: 4, watts: 80, daily_hours: 10, is_essential: true },
        { id: "init-2", preset: "LED Bulb", appliance_name: "LED Bulb", quantity: 8, watts: 12, daily_hours: 6, is_essential: true },
    ]);

    const [calculation, setCalculation] = useState(null);
    const [calculating, setCalculating] = useState(false);
    const [saving, setSaving] = useState(false);
    const [downloadingPdf, setDownloadingPdf] = useState(false);

    const [requests, setRequests] = useState([]);
    const [loadingRequests, setLoadingRequests] = useState(false);

    // Admin catalogue state
    const [catalogItems, setCatalogItems] = useState([]);
    const [catalogFilter, setCatalogFilter] = useState("all");
    const [settingsDraft, setSettingsDraft] = useState({});
    const [catalogForm, setCatalogForm] = useState({
        category: "inverter",
        brand: "",
        model: "",
        rated_capacity_w: "",
        capacity_ah: "",
        capacity_kwh: "",
        voltage: "",
        supported_solar_input_w: "",
        phase_type: "",
        price_pkr: "",
        is_available: true,
        is_default: false,
        notes: "",
    });
    const [editingCatalogId, setEditingCatalogId] = useState(null);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const steps = [
        { num: 1, title: "User Info", icon: RiUserLine },
        { num: 2, title: "Electricity Details", icon: RiFlashlightLine },
        { num: 3, title: "Add Appliances", icon: RiAddLine },
        { num: 4, title: "Battery Backup", icon: RiBattery2ChargeLine },
        { num: 5, title: "Calculation", icon: RiCalculatorLine },
        { num: 6, title: "Summary & Cost", icon: RiSunLine },
    ];

    // Live client preview of appliance load totals (authoritative sizing always comes from backend!)
    const applianceTotals = useMemo(() => {
        let connectedWatts = 0;
        let essentialWatts = 0;
        let dailyWh = 0;
        appliances.forEach((item) => {
            const qty = Math.max(0, Number(item.quantity) || 0);
            const watts = Math.max(0, Number(item.watts) || 0);
            const hours = Math.max(0, Number(item.daily_hours) || 0);
            const itemConnected = qty * watts;
            connectedWatts += itemConnected;
            if (item.is_essential) essentialWatts += itemConnected;
            dailyWh += itemConnected * hours;
        });
        return {
            connectedWatts,
            essentialWatts,
            dailyWh,
            dailyKwh: dailyWh / 1000,
            monthlyKwh: (dailyWh / 1000) * 30,
        };
    }, [appliances]);

    const loadConfig = async () => {
        try {
            setLoadingConfig(true);
            const res = await solarInstallationService.getConfig();
            const data = res?.data || {};
            setConfig(data);
            setSettingsDraft(data.settings || {});
        } catch (err) {
            console.error("Failed to load solar config:", err);
        } finally {
            setLoadingConfig(false);
        }
    };

    const loadRequests = async () => {
        try {
            setLoadingRequests(true);
            const res = await solarInstallationService.getRequests();
            const list = res?.data?.data || res?.data || [];
            setRequests(Array.isArray(list) ? list : []);
        } catch (err) {
            setError(err?.response?.data?.message || "Failed to load saved requests.");
        } finally {
            setLoadingRequests(false);
        }
    };

    const loadCatalog = async () => {
        if (!isAdmin) return;
        try {
            const res = await solarInstallationService.getCatalog();
            setCatalogItems(Array.isArray(res?.data) ? res.data : []);
        } catch (err) {
            console.error("Failed to load catalog:", err);
        }
    };

    useEffect(() => {
        loadConfig();
        loadRequests();
        if (isAdmin) {
            loadCatalog();
        }
    }, [isAdmin]);

    const handleFormChange = (e) => {
        const { name, value, type, checked } = e.target;
        setInputsDirty(true);
        setForm((prev) => ({
            ...prev,
            [name]: type === "checkbox" ? checked : value,
        }));
    };

    const handlePresetChange = (id, presetName) => {
        setInputsDirty(true);
        const preset = STANDARD_APPLIANCES.find((a) => a.name === presetName);
        setAppliances((prev) =>
            prev.map((item) => {
                if (item.id !== id) return item;
                if (!preset) return { ...item, preset: presetName };
                return {
                    ...item,
                    preset: presetName,
                    appliance_name: presetName === "Other" ? "" : preset.name,
                    watts: preset.watts,
                    daily_hours: preset.hours,
                    is_essential: preset.essential,
                };
            })
        );
    };

    const handleApplianceChange = (id, field, value) => {
        setInputsDirty(true);
        setAppliances((prev) =>
            prev.map((item) =>
                item.id === id ? { ...item, [field]: value } : item
            )
        );
    };

    const addAppliance = () => {
        setInputsDirty(true);
        setAppliances((prev) => [...prev, createEmptyAppliance()]);
    };

    const removeAppliance = (id) => {
        setInputsDirty(true);
        setAppliances((prev) => (prev.length > 1 ? prev.filter((item) => item.id !== id) : prev));
    };

    const buildPayload = () => ({
        customer_name: form.customer_name.trim(),
        city: form.city.trim(),
        roof_area_sqft: form.roof_area_sqft !== "" ? Number(form.roof_area_sqft) : null,
        monthly_units: form.monthly_units !== "" ? Number(form.monthly_units) : null,
        average_monthly_bill: form.average_monthly_bill !== "" ? Number(form.average_monthly_bill) : null,
        usage_pattern: form.usage_pattern,
        battery_backup_required: Boolean(form.battery_backup_required),
        backup_hours: form.battery_backup_required ? Number(form.backup_hours || 4) : null,
        battery_voltage: form.battery_backup_required ? Number(form.battery_voltage || 48) : null,
        notes: form.notes || null,
        appliances: appliances.map((a) => ({
            appliance_name: String(a.appliance_name || a.preset || "Custom Appliance").trim(),
            quantity: Math.max(1, Number(a.quantity) || 1),
            watts: Math.max(1, Number(a.watts) || 1),
            daily_hours: Math.max(0.1, Math.min(24, Number(a.daily_hours) || 1)),
            is_essential: Boolean(a.is_essential),
        })),
    });

    const validateStep = (targetStep) => {
        setError("");
        if (targetStep >= 2) {
            if (!form.customer_name.trim()) {
                setError("Please enter your name.");
                return false;
            }
            if (!form.city.trim()) {
                setError("Please enter or select your city/location.");
                return false;
            }
        }
        if (targetStep >= 4) {
            if (!appliances.length) {
                setError("Please add at least one appliance.");
                return false;
            }
            const invalid = appliances.some(
                (a) => !String(a.appliance_name || "").trim() || Number(a.quantity) < 1 || Number(a.watts) <= 0 || Number(a.daily_hours) <= 0
            );
            if (invalid) {
                setError("Please ensure every appliance has a name, quantity ≥ 1, watts > 0, and daily hours > 0.");
                return false;
            }
        }
        return true;
    };

    const runCalculation = async (advanceToSummary = true) => {
        if (!validateStep(4)) return;
        try {
            setCalculating(true);
            setError("");
            setSuccess("");
            const res = await solarInstallationService.calculate(buildPayload());
            setCalculation(res?.data || null);
            setInputsDirty(false);
            if (advanceToSummary) {
                setStep(6);
            }
        } catch (err) {
            setError(err?.response?.data?.message || "Calculation failed. Please check your inputs.");
        } finally {
            setCalculating(false);
        }
    };

    const handleNext = async () => {
        const next = step + 1;
        if (!validateStep(next)) return;
        if (next === 5) {
            setStep(5);
            await runCalculation(false);
            return;
        }
        if (next === 6) {
            await runCalculation(true);
            return;
        }
        setStep(next);
    };

    const handleSaveRequest = async () => {
        if (!validateStep(4)) return;
        try {
            setSaving(true);
            setError("");
            setSuccess("");
            const payload = buildPayload();
            const res = editingRequestId
                ? await solarInstallationService.updateRequest(editingRequestId, payload)
                : await solarInstallationService.saveRequest(payload);
            const saved = res?.data;
            if (saved) {
                setEditingRequestId(saved.id);
                setCalculation(saved);
                setInputsDirty(false);
            }
            setSuccess(
                editingRequestId
                    ? `Saved estimate #${editingRequestId} updated successfully.`
                    : "Solar installation recommendation saved successfully."
            );
            await loadRequests();
        } catch (err) {
            setError(err?.response?.data?.message || "Failed to save solar installation request.");
        } finally {
            setSaving(false);
        }
    };

    const handleLoadSavedRequest = async (req) => {
        try {
            setLoadingEditId(req.id);
            setError("");
            setSuccess("");

            // Always fetch the complete, authoritative saved estimate from the backend
            const res = await solarInstallationService.getRequest(req.id);
            const full = res?.data || req;

            setEditingRequestId(full.id);
            setForm({
                customer_name: full.customer_name || "",
                city: full.city || "",
                roof_area_sqft: full.roof_area_sqft ?? "",
                monthly_units: full.monthly_units ?? "",
                average_monthly_bill: full.average_monthly_bill ?? "",
                usage_pattern: full.usage_pattern || "both",
                battery_backup_required: Boolean(full.battery_backup_required),
                backup_hours: full.backup_hours ?? 4,
                battery_voltage: full.battery_voltage ?? 48,
                notes: full.notes || "",
            });
            if (Array.isArray(full.appliances) && full.appliances.length) {
                setAppliances(
                    full.appliances.map((a) => ({
                        id: `saved-${a.id || Math.random()}`,
                        preset: STANDARD_APPLIANCES.some((p) => p.name === a.appliance_name) ? a.appliance_name : "Other",
                        appliance_name: a.appliance_name,
                        quantity: Number(a.quantity),
                        watts: Number(a.watts),
                        daily_hours: Number(a.daily_hours),
                        is_essential: Boolean(a.is_essential),
                    }))
                );
            } else {
                setAppliances([createEmptyAppliance()]);
            }
            setCalculation(full);
            setInputsDirty(false);
            setActiveTab("calculator");
            setStep(1);
            setSuccess(`Editing saved estimate #${full.id}. Review or modify any step, then recalculate and click Update Estimate.`);
        } catch (err) {
            setError(err?.response?.data?.message || "Failed to load saved estimate from the server.");
        } finally {
            setLoadingEditId(null);
        }
    };

    const handleDeleteRequest = async (id) => {
        if (!window.confirm("Delete this saved solar installation estimate?")) return;
        try {
            await solarInstallationService.deleteRequest(id);
            if (editingRequestId === id) {
                setEditingRequestId(null);
            }
            setSuccess("Estimate deleted.");
            await loadRequests();
        } catch (err) {
            setError(err?.response?.data?.message || "Failed to delete estimate.");
        }
    };

    const handleDownloadPdf = async (id = editingRequestId) => {
        if (!id) {
            setError("Please save the estimate first before downloading the PDF.");
            return;
        }
        try {
            setDownloadingPdf(true);
            setError("");
            await solarInstallationService.downloadPdf(id);
        } catch (err) {
            setError("Failed to download PDF report.");
        } finally {
            setDownloadingPdf(false);
        }
    };

    // Admin catalogue handlers
    const handleSaveCatalogItem = async (e) => {
        e.preventDefault();
        try {
            setError("");
            setSuccess("");
            const payload = {
                ...catalogForm,
                rated_capacity_w: catalogForm.rated_capacity_w !== "" ? Number(catalogForm.rated_capacity_w) : null,
                capacity_ah: catalogForm.capacity_ah !== "" ? Number(catalogForm.capacity_ah) : null,
                capacity_kwh: catalogForm.capacity_kwh !== "" ? Number(catalogForm.capacity_kwh) : null,
                voltage: catalogForm.voltage !== "" ? Number(catalogForm.voltage) : null,
                supported_solar_input_w: catalogForm.supported_solar_input_w !== "" ? Number(catalogForm.supported_solar_input_w) : null,
                price_pkr: catalogForm.price_pkr !== "" ? Number(catalogForm.price_pkr) : null,
            };
            if (editingCatalogId) {
                await solarInstallationService.updateCatalogItem(editingCatalogId, payload);
                setSuccess("Equipment catalogue item updated.");
            } else {
                await solarInstallationService.createCatalogItem(payload);
                setSuccess("Equipment catalogue item added.");
            }
            setEditingCatalogId(null);
            setCatalogForm({
                category: "inverter",
                brand: "",
                model: "",
                rated_capacity_w: "",
                capacity_ah: "",
                capacity_kwh: "",
                voltage: "",
                supported_solar_input_w: "",
                phase_type: "",
                price_pkr: "",
                is_available: true,
                is_default: false,
                notes: "",
            });
            await loadCatalog();
            await loadConfig();
        } catch (err) {
            setError(err?.response?.data?.message || "Failed to save catalogue item.");
        }
    };

    const handleEditCatalogItem = (item) => {
        setEditingCatalogId(item.id);
        setCatalogForm({
            category: item.category,
            brand: item.brand || "",
            model: item.model || "",
            rated_capacity_w: item.rated_capacity_w ?? "",
            capacity_ah: item.capacity_ah ?? "",
            capacity_kwh: item.capacity_kwh ?? "",
            voltage: item.voltage ?? "",
            supported_solar_input_w: item.supported_solar_input_w ?? "",
            phase_type: item.phase_type || "",
            price_pkr: item.price_pkr ?? "",
            is_available: Boolean(item.is_available),
            is_default: Boolean(item.is_default),
            notes: item.notes || "",
        });
    };

    const handleDeleteCatalogItem = async (id) => {
        if (!window.confirm("Remove this item from the equipment catalogue?")) return;
        try {
            await solarInstallationService.deleteCatalogItem(id);
            setSuccess("Catalogue item deleted.");
            await loadCatalog();
            await loadConfig();
        } catch (err) {
            setError(err?.response?.data?.message || "Failed to delete item.");
        }
    };

    const handleSaveSettings = async () => {
        try {
            setError("");
            setSuccess("");
            const entries = Object.entries(settingsDraft).map(([key, value]) => ({
                key,
                value: value === "" ? null : value,
            }));
            await solarInstallationService.updateSettings(entries);
            setSuccess("System pricing & calculation settings updated.");
            await loadConfig();
        } catch (err) {
            setError(err?.response?.data?.message || "Failed to update settings.");
        }
    };

    const openCatalogForMissingItem = (category, prefill = {}) => {
        setEditingCatalogId(null);
        setCatalogFilter(category);
        setCatalogForm({
            category,
            brand: "",
            model: "",
            rated_capacity_w: prefill.rated_capacity_w ?? "",
            capacity_ah: prefill.capacity_ah ?? "",
            capacity_kwh: prefill.capacity_kwh ?? "",
            voltage: prefill.voltage ?? "",
            supported_solar_input_w: prefill.supported_solar_input_w ?? "",
            phase_type: prefill.phase_type ?? "",
            price_pkr: "",
            is_available: true,
            is_default: false,
            notes: "",
        });
        setActiveTab("catalog");
        loadCatalog();
    };

    const filteredCatalogItems = useMemo(() => {
        if (catalogFilter === "all") return catalogItems;
        return catalogItems.filter((item) => item.category === catalogFilter);
    }, [catalogItems, catalogFilter]);

    const startNewEstimate = () => {
        setEditingRequestId(null);
        setCalculation(null);
        setInputsDirty(false);
        setStep(1);
        setActiveTab("calculator");
        setSuccess("");
        setError("");
    };

    return (
        <div className="solar-install-page">
            {/* HEADER */}
            <header className="solar-install-header">
                <button
                    type="button"
                    className="si-back-btn"
                    onClick={() => navigate("/comparison-ac-dc")}
                >
                    <RiArrowLeftLine />
                    Back to AC &amp; DC
                </button>

                <div className="si-title-wrap">
                    <div className="si-title-icon">
                        <RiSunLine />
                    </div>
                    <div>
                        <h1>Solar Installation Recommendation</h1>
                        <p>Estimate solar panels, inverter, battery backup, and installation cost from your load</p>
                    </div>
                </div>
            </header>

            {/* TABS */}
            <div className="si-tabs">
                <button
                    type="button"
                    className={activeTab === "calculator" ? "active" : ""}
                    onClick={() => setActiveTab("calculator")}
                >
                    <RiCalculatorLine />
                    Calculator
                </button>
                <button
                    type="button"
                    className={activeTab === "history" ? "active" : ""}
                    onClick={() => { setActiveTab("history"); loadRequests(); }}
                >
                    <RiFileList3Line />
                    {`Saved Estimates (${requests.length})`}
                </button>
                {isAdmin && (
                    <button
                        type="button"
                        className={activeTab === "catalog" ? "active" : ""}
                        onClick={() => { setActiveTab("catalog"); loadCatalog(); }}
                    >
                        <RiSettings3Line />
                        Equipment &amp; Pricing
                    </button>
                )}
            </div>

            {error && (
                <div className="si-alert error">
                    <RiCloseLine />
                    <span>{error}</span>
                </div>
            )}
            {success && (
                <div className="si-alert success">
                    <RiCheckLine />
                    <span>{success}</span>
                </div>
            )}

            {/* CALCULATOR TAB */}
            {activeTab === "calculator" && (
                <>
                    {/* STEPPER */}
                    <div className="si-stepper">
                        {steps.map((s) => {
                            const Icon = s.icon;
                            const isActive = step === s.num;
                            const isDone = step > s.num;
                            return (
                                <button
                                    key={s.num}
                                    type="button"
                                    className={`si-step ${isActive ? "active" : ""} ${isDone ? "done" : ""}`}
                                    onClick={() => {
                                        if (s.num <= step || validateStep(s.num)) {
                                            setStep(s.num);
                                            if (s.num === 5 || s.num === 6) runCalculation(false);
                                        }
                                    }}
                                >
                                    <span className="si-step-num">
                                        {isDone ? <RiCheckLine /> : <Icon />}
                                    </span>
                                    <span className="si-step-label">{s.title}</span>
                                </button>
                            );
                        })}
                    </div>

                    {editingRequestId && (
                        <div className="si-editing-banner">
                            <div>
                                <strong>Editing Saved Estimate #{editingRequestId}</strong>
                                <span>{inputsDirty ? " — Inputs modified; Step 5/6 will recalculate." : " — Modify any step and click Update Estimate on Step 6."}</span>
                            </div>
                            <button type="button" className="si-btn secondary" onClick={startNewEstimate}>
                                Cancel Edit
                            </button>
                        </div>
                    )}

                    <div className="si-card">
                        {/* STEP 1: USER INFORMATION */}
                        {step === 1 && (
                            <div className="si-step-content">
                                <h2>Step 1: User Information</h2>
                                <p className="si-helper">
                                    Provide basic customer and location details so we can estimate peak sunlight hours.
                                </p>
                                <div className="si-grid-2">
                                    <label className="si-field">
                                        <span>User Name *</span>
                                        <input
                                            type="text"
                                            name="customer_name"
                                            value={form.customer_name}
                                            onChange={handleFormChange}
                                            placeholder="e.g. Muhammad Ali"
                                        />
                                    </label>
                                    <label className="si-field">
                                        <span>City / Location *</span>
                                        <input
                                            type="text"
                                            name="city"
                                            list="pk-cities"
                                            value={form.city}
                                            onChange={handleFormChange}
                                            placeholder="e.g. Peshawar, Lahore, Karachi"
                                        />
                                        <datalist id="pk-cities">
                                            {PAKISTAN_CITIES.map((city) => (
                                                <option value={city} key={city} />
                                            ))}
                                        </datalist>
                                    </label>
                                    <label className="si-field">
                                        <span>Available Roof Area (sq ft, optional)</span>
                                        <input
                                            type="number"
                                            min="0"
                                            name="roof_area_sqft"
                                            value={form.roof_area_sqft}
                                            onChange={handleFormChange}
                                            placeholder="e.g. 500"
                                        />
                                    </label>
                                </div>
                            </div>
                        )}

                        {/* STEP 2: ELECTRICITY DETAILS */}
                        {step === 2 && (
                            <div className="si-step-content">
                                <h2>Step 2: Electricity Details</h2>
                                <p className="si-helper">
                                    Share your average monthly bill details and when electricity is used most.
                                </p>
                                <div className="si-grid-2">
                                    <label className="si-field">
                                        <span>Monthly Electricity Units (kWh)</span>
                                        <input
                                            type="number"
                                            min="0"
                                            name="monthly_units"
                                            value={form.monthly_units}
                                            onChange={handleFormChange}
                                            placeholder="e.g. 450"
                                        />
                                    </label>
                                    <label className="si-field">
                                        <span>Average Monthly Electricity Bill (PKR)</span>
                                        <input
                                            type="number"
                                            min="0"
                                            name="average_monthly_bill"
                                            value={form.average_monthly_bill}
                                            onChange={handleFormChange}
                                            placeholder="e.g. 22000"
                                        />
                                    </label>
                                    <label className="si-field">
                                        <span>Electricity Usage Pattern *</span>
                                        <select
                                            name="usage_pattern"
                                            value={form.usage_pattern}
                                            onChange={handleFormChange}
                                        >
                                            <option value="daytime">Daytime (Mostly 9 AM – 5 PM)</option>
                                            <option value="nighttime">Nighttime (Mostly Evening / Night)</option>
                                            <option value="both">Both (Day and Night)</option>
                                        </select>
                                    </label>
                                </div>
                            </div>
                        )}

                        {/* STEP 3: APPLIANCE LOAD CALCULATOR */}
                        {step === 3 && (
                            <div className="si-step-content">
                                <div className="si-section-row">
                                    <div>
                                        <h2>Step 3: Appliance Load Calculator</h2>
                                        <p className="si-helper">
                                            Add every appliance you plan to run. Daily Energy (Wh) = Quantity × Watts × Hours/day.
                                        </p>
                                    </div>
                                    <button type="button" className="si-btn secondary" onClick={addAppliance}>
                                        <RiAddLine /> Add Appliance
                                    </button>
                                </div>

                                <div className="si-table-wrap">
                                    <table className="si-table">
                                        <thead>
                                            <tr>
                                                <th>Preset</th>
                                                <th>Appliance Name</th>
                                                <th>Qty</th>
                                                <th>Watts</th>
                                                <th>Hours/Day</th>
                                                <th>Essential</th>
                                                <th>Daily Wh</th>
                                                <th>Daily kWh</th>
                                                <th></th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {appliances.map((item) => {
                                                const dailyWh =
                                                    (Number(item.quantity) || 0) *
                                                    (Number(item.watts) || 0) *
                                                    (Number(item.daily_hours) || 0);
                                                return (
                                                    <tr key={item.id}>
                                                        <td>
                                                            <select
                                                                value={item.preset}
                                                                onChange={(e) => handlePresetChange(item.id, e.target.value)}
                                                            >
                                                                {STANDARD_APPLIANCES.map((p) => (
                                                                    <option key={p.name} value={p.name}>{p.name}</option>
                                                                ))}
                                                            </select>
                                                        </td>
                                                        <td>
                                                            <input
                                                                type="text"
                                                                value={item.appliance_name}
                                                                onChange={(e) => handleApplianceChange(item.id, "appliance_name", e.target.value)}
                                                                placeholder="Custom name"
                                                            />
                                                        </td>
                                                        <td>
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                className="num-input"
                                                                value={item.quantity}
                                                                onChange={(e) => handleApplianceChange(item.id, "quantity", e.target.value)}
                                                            />
                                                        </td>
                                                        <td>
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                className="num-input"
                                                                value={item.watts}
                                                                onChange={(e) => handleApplianceChange(item.id, "watts", e.target.value)}
                                                            />
                                                        </td>
                                                        <td>
                                                            <input
                                                                type="number"
                                                                min="0.1"
                                                                max="24"
                                                                step="0.5"
                                                                className="num-input"
                                                                value={item.daily_hours}
                                                                onChange={(e) => handleApplianceChange(item.id, "daily_hours", e.target.value)}
                                                            />
                                                        </td>
                                                        <td className="center">
                                                            <input
                                                                type="checkbox"
                                                                checked={Boolean(item.is_essential)}
                                                                onChange={(e) => handleApplianceChange(item.id, "is_essential", e.target.checked)}
                                                                title="Include in battery backup calculation"
                                                            />
                                                        </td>
                                                        <td className="num">{formatNum(dailyWh, 0)}</td>
                                                        <td className="num">{formatNum(dailyWh / 1000, 2)}</td>
                                                        <td>
                                                            <button
                                                                type="button"
                                                                className="si-icon-btn danger"
                                                                onClick={() => removeAppliance(item.id)}
                                                                disabled={appliances.length === 1}
                                                                title="Remove appliance"
                                                            >
                                                                <RiDeleteBinLine />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="si-metrics-row">
                                    <div className="si-metric">
                                        <span>Total Connected Load</span>
                                        <strong>{formatNum(applianceTotals.connectedWatts, 0)} W</strong>
                                    </div>
                                    <div className="si-metric">
                                        <span>Essential Backup Load</span>
                                        <strong>{formatNum(applianceTotals.essentialWatts, 0)} W</strong>
                                    </div>
                                    <div className="si-metric">
                                        <span>Est. Daily Energy</span>
                                        <strong>{formatNum(applianceTotals.dailyKwh, 2)} kWh/day</strong>
                                    </div>
                                    <div className="si-metric">
                                        <span>Est. Monthly Energy</span>
                                        <strong>{formatNum(applianceTotals.monthlyKwh, 1)} kWh/mo</strong>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* STEP 4: BATTERY BACKUP REQUIREMENTS */}
                        {step === 4 && (
                            <div className="si-step-content">
                                <h2>Step 4: Battery Backup Requirements</h2>
                                <p className="si-helper">
                                    If you need electricity during nighttime or load-shedding, enable battery backup below.
                                </p>
                                <div className="si-radio-cards">
                                    <button
                                        type="button"
                                        className={!form.battery_backup_required ? "active" : ""}
                                        onClick={() => {
                                            setInputsDirty(true);
                                            setForm((p) => ({ ...p, battery_backup_required: false }));
                                        }}
                                    >
                                        <RiSunLine />
                                        <div>
                                            <strong>No Battery Backup</strong>
                                            <span>On-grid / daytime solar only. Battery cost excluded.</span>
                                        </div>
                                    </button>
                                    <button
                                        type="button"
                                        className={form.battery_backup_required ? "active" : ""}
                                        onClick={() => {
                                            setInputsDirty(true);
                                            setForm((p) => ({ ...p, battery_backup_required: true }));
                                        }}
                                    >
                                        <RiBattery2ChargeLine />
                                        <div>
                                            <strong>Yes, Battery Backup Required</strong>
                                            <span>Calculate battery bank from essential appliances.</span>
                                        </div>
                                    </button>
                                </div>

                                {form.battery_backup_required && (
                                    <div className="si-grid-2" style={{ marginTop: 18 }}>
                                        <label className="si-field">
                                            <span>Desired Backup Hours</span>
                                            <input
                                                type="number"
                                                min="0.5"
                                                max="24"
                                                step="0.5"
                                                name="backup_hours"
                                                value={form.backup_hours}
                                                onChange={handleFormChange}
                                            />
                                        </label>
                                        <label className="si-field">
                                            <span>Battery Bank Voltage (V)</span>
                                            <select
                                                name="battery_voltage"
                                                value={form.battery_voltage}
                                                onChange={handleFormChange}
                                            >
                                                <option value={12}>12V (Small systems)</option>
                                                <option value={24}>24V (Medium systems)</option>
                                                <option value={48}>48V (Standard hybrid systems)</option>
                                            </select>
                                        </label>
                                        <div className="si-info-box">
                                            <strong>Essential Load Selected:</strong> {formatNum(applianceTotals.essentialWatts, 0)} W
                                            <br />
                                            <small>
                                                Note: If battery prices are not yet configured in the admin catalogue, the system will still recommend capacity without inventing a price.
                                            </small>
                                        </div>
                                    </div>
                                )}

                                <label className="si-field" style={{ marginTop: 18 }}>
                                    <span>Additional Notes (optional)</span>
                                    <textarea
                                        name="notes"
                                        rows={2}
                                        value={form.notes}
                                        onChange={handleFormChange}
                                        placeholder="Any specific shading, roof, or backup requirements..."
                                    />
                                </label>
                            </div>
                        )}

                        {/* STEP 5: CALCULATION PREVIEW */}
                        {step === 5 && (
                            <div className="si-step-content">
                                <h2>Step 5: Solar System Calculation</h2>
                                <p className="si-helper">
                                    All calculations are performed authoritatively on the server using configurable assumptions.
                                </p>
                                {calculating ? (
                                    <div className="si-loading">
                                        <RiLoader4Line className="si-spin" />
                                        <span>Calculating solar system sizing...</span>
                                    </div>
                                ) : calculation ? (
                                    <>
                                        <div className="si-metrics-row">
                                            <div className="si-metric">
                                                <span>Connected Load</span>
                                                <strong>{formatNum(calculation.total_connected_load_watts, 0)} W</strong>
                                            </div>
                                            <div className="si-metric">
                                                <span>Estimated Peak Load</span>
                                                <strong>{formatNum(calculation.estimated_peak_load_watts, 0)} W</strong>
                                            </div>
                                            <div className="si-metric">
                                                <span>Daily Consumption</span>
                                                <strong>{formatNum(calculation.daily_energy_kwh, 2)} kWh</strong>
                                            </div>
                                            <div className="si-metric">
                                                <span>Recommended Solar</span>
                                                <strong>{formatNum(calculation.recommended_solar_watts, 0)} W</strong>
                                            </div>
                                        </div>

                                        <div className="si-assumptions-box">
                                            <h3>Configurable Assumptions Used</h3>
                                            <div className="si-assumptions-grid">
                                                <div><span>City / Peak Sun Hours</span><strong>{calculation.assumptions?.city} ({calculation.assumptions?.peak_sun_hours} hrs/day)</strong></div>
                                                <div><span>System Efficiency</span><strong>{Math.round((calculation.assumptions?.system_efficiency || 0.8) * 100)}%</strong></div>
                                                <div><span>Simultaneous Load Factor</span><strong>{Math.round((calculation.assumptions?.simultaneous_load_factor || 0.75) * 100)}%</strong></div>
                                                <div><span>Usage Pattern Factor</span><strong>{calculation.assumptions?.usage_pattern} (×{calculation.assumptions?.usage_pattern_factor})</strong></div>
                                                <div><span>Panel Rating / Price</span><strong>{formatNum(calculation.panel_wattage, 0)}W / {formatPKR(calculation.panel_unit_price)}</strong></div>
                                                <div><span>Inverter Safety Margin</span><strong>×{calculation.assumptions?.inverter_safety_margin}</strong></div>
                                            </div>
                                        </div>

                                        {calculation.calculation_summary?.inverter_analysis && (
                                            <div className="si-reasoning-box">
                                                <h3>Inverter Sizing &amp; Compatibility Check</h3>
                                                <p>{calculation.calculation_summary.inverter_analysis.reasoning}</p>
                                                <div className="si-reasoning-meta">
                                                    <span><strong>Peak Load × Margin:</strong> {formatNum(calculation.calculation_summary.inverter_analysis.peak_load_with_margin_w, 0)} W</span>
                                                    <span><strong>Min Solar-Compatible:</strong> {formatNum(calculation.calculation_summary.inverter_analysis.min_solar_compatible_inverter_w, 0)} W</span>
                                                    <span><strong>Recommended Inverter:</strong> {formatNum(calculation.recommended_inverter_watts, 0)} W</span>
                                                </div>
                                                <p className={`si-compat-line ${calculation.calculation_summary.inverter_analysis.compatibility_status}`}>
                                                    {calculation.calculation_summary.inverter_analysis.compatibility_message}
                                                </p>
                                            </div>
                                        )}

                                        {calculation.battery_backup_required && calculation.calculation_summary?.battery_analysis && (
                                            <div className="si-reasoning-box">
                                                <h3>Battery Sizing Calculation</h3>
                                                <p>{calculation.calculation_summary.battery_analysis.reasoning}</p>
                                                <div className="si-reasoning-meta">
                                                    <span><strong>Essential Load:</strong> {formatNum(calculation.calculation_summary.battery_analysis.essential_load_watts, 0)} W</span>
                                                    <span><strong>Backup Hours:</strong> {calculation.calculation_summary.battery_analysis.backup_hours} hrs</span>
                                                    <span><strong>Usable DoD:</strong> {Math.round((calculation.calculation_summary.battery_analysis.usable_dod || 0.5) * 100)}%</span>
                                                    <span><strong>Efficiency:</strong> {Math.round((calculation.calculation_summary.battery_analysis.battery_efficiency || 0.85) * 100)}%</span>
                                                </div>
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <button type="button" className="si-btn primary" onClick={() => runCalculation(false)}>
                                        <RiCalculatorLine /> Calculate Now
                                    </button>
                                )}
                            </div>
                        )}

                        {/* STEP 6: RECOMMENDATION & COST SUMMARY */}
                        {step === 6 && calculation && (
                            <div className="si-step-content si-summary">
                                <div className="si-section-row">
                                    <div>
                                        <h2>Step 6: Recommendation &amp; Cost Summary</h2>
                                        <p className="si-helper">
                                            {form.customer_name} — {form.city}
                                            {editingRequestId ? ` (Saved Estimate #${editingRequestId})` : " (Unsaved Preview)"}
                                        </p>
                                    </div>
                                    <div className="si-summary-actions">
                                        <button type="button" className="si-btn primary" onClick={handleSaveRequest} disabled={saving}>
                                            {saving ? <RiLoader4Line className="si-spin" /> : <RiSaveLine />}
                                            {editingRequestId ? "Update Estimate" : "Save Estimate"}
                                        </button>
                                        <button type="button" className="si-btn secondary" onClick={() => handleDownloadPdf()} disabled={downloadingPdf || !editingRequestId} title={editingRequestId ? "Download PDF report" : "Save the estimate first to download PDF"}>
                                            {downloadingPdf ? <RiLoader4Line className="si-spin" /> : <RiDownloadLine />}
                                            PDF
                                        </button>
                                    </div>
                                </div>

                                {!calculation.is_estimate_complete && (
                                    <div className="si-warning-banner">
                                        <RiErrorWarningLine />
                                        <div>
                                            <strong>Incomplete Estimate:</strong> The final total cannot be finalized until all required equipment prices are configured.
                                            <ul>
                                                {(calculation.missing_price_items || []).map((m, i) => (
                                                    <li key={i}><strong>{m.item}:</strong> {m.message}</li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>
                                )}

                                <h3 className="si-subheading">Recommended Solar System</h3>
                                <div className="si-summary-cards">
                                    <div className="si-kpi">
                                        <span>Recommended Capacity</span>
                                        <strong>{formatNum(calculation.recommended_solar_watts, 0)} W</strong>
                                        <small>Calculated requirement</small>
                                    </div>
                                    <div className="si-kpi accent">
                                        <span>Solar Panels Required</span>
                                        <strong>{calculation.panel_count} × {formatNum(calculation.panel_wattage, 0)}W</strong>
                                        <small>Actual: {formatNum(calculation.actual_panel_capacity_watts, 0)} W</small>
                                    </div>
                                    <div className="si-kpi">
                                        <span>Recommended Inverter</span>
                                        <strong>{formatNum(calculation.recommended_inverter_watts, 0)} W</strong>
                                        <small>
                                            {calculation.calculation_summary?.selected_inverter
                                                ? `${calculation.calculation_summary.selected_inverter.brand ? calculation.calculation_summary.selected_inverter.brand + " " : ""}${calculation.calculation_summary.selected_inverter.model}`
                                                : "No matching inverter configured"}
                                        </small>
                                    </div>
                                    <div className="si-kpi">
                                        <span>Battery Backup</span>
                                        <strong>
                                            {calculation.battery_backup_required
                                                ? `${formatNum(calculation.recommended_battery_kwh, 2)} kWh`
                                                : "Not Required"}
                                        </strong>
                                        <small>
                                            {calculation.battery_backup_required && calculation.recommended_battery_ah
                                                ? `${formatNum(calculation.recommended_battery_ah, 0)} Ah @ ${calculation.battery_voltage}V`
                                                : "Battery cost excluded"}
                                        </small>
                                    </div>
                                </div>

                                {/* Dedicated Equipment Details: Inverter & Battery */}
                                <div className="si-equip-detail-grid">
                                    <div className={`si-equip-card ${calculation.calculation_summary?.selected_inverter ? "matched" : "missing"}`}>
                                        <div className="si-equip-card-head">
                                            <RiFlashlightLine />
                                            <strong>Inverter Recommendation</strong>
                                            <span className={`si-badge ${calculation.calculation_summary?.inverter_analysis?.compatibility_status === "compatible" ? "complete" : "incomplete"}`}>
                                                {calculation.calculation_summary?.inverter_analysis?.compatibility_status === "compatible"
                                                    ? "Compatible"
                                                    : calculation.calculation_summary?.inverter_analysis?.compatibility_status === "compatible_unpriced"
                                                        ? "Unpriced"
                                                        : "Not Configured"}
                                            </span>
                                        </div>
                                        {calculation.calculation_summary?.selected_inverter ? (
                                            <div className="si-equip-specs">
                                                <div><span>Brand</span><strong>{calculation.calculation_summary.selected_inverter.brand || "—"}</strong></div>
                                                <div><span>Model</span><strong>{calculation.calculation_summary.selected_inverter.model}</strong></div>
                                                <div><span>Rated Capacity</span><strong>{formatNum(calculation.calculation_summary.selected_inverter.rated_capacity_w, 0)} W</strong></div>
                                                <div><span>Phase / Type</span><strong>{calculation.calculation_summary.selected_inverter.phase_type || "—"}</strong></div>
                                                <div><span>Max Solar Input</span><strong>{calculation.calculation_summary.selected_inverter.supported_solar_input_w ? `${formatNum(calculation.calculation_summary.selected_inverter.supported_solar_input_w, 0)} W` : "Not specified"}</strong></div>
                                                <div><span>Unit / Total Price</span><strong>{formatPKR(calculation.total_inverter_cost)}</strong></div>
                                            </div>
                                        ) : (
                                            <div className="si-missing-card-body">
                                                <p><strong>No matching inverter configured</strong> for <strong>{formatNum(calculation.recommended_inverter_watts, 0)} W</strong> load and <strong>{formatNum(calculation.actual_panel_capacity_watts, 0)} W</strong> solar array.</p>
                                                {isAdmin && (
                                                    <button
                                                        type="button"
                                                        className="si-btn secondary no-print"
                                                        onClick={() =>
                                                            openCatalogForMissingItem("inverter", {
                                                                rated_capacity_w: calculation.recommended_inverter_watts,
                                                                supported_solar_input_w: Math.ceil((calculation.actual_panel_capacity_watts || 0) * 1.15 / 500) * 500,
                                                                phase_type: calculation.recommended_inverter_watts >= 8000 ? "Three Phase / Hybrid" : "Single Phase / Hybrid",
                                                            })
                                                        }
                                                    >
                                                        <RiAddLine /> Add Matching Inverter
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                        {calculation.calculation_summary?.inverter_analysis?.reasoning && (
                                            <p className="si-equip-reason">{calculation.calculation_summary.inverter_analysis.reasoning}</p>
                                        )}
                                    </div>

                                    {calculation.battery_backup_required && (
                                        <div className={`si-equip-card ${calculation.total_battery_cost !== null ? "matched" : "missing"}`}>
                                            <div className="si-equip-card-head">
                                                <RiBattery2ChargeLine />
                                                <strong>Battery Recommendation</strong>
                                                <span className={`si-badge ${calculation.total_battery_cost !== null ? "complete" : "incomplete"}`}>
                                                    {calculation.total_battery_cost !== null ? "Configured" : "Price Missing"}
                                                </span>
                                            </div>
                                            <div className="si-equip-specs">
                                                <div><span>Recommended Capacity</span><strong>{formatNum(calculation.recommended_battery_kwh, 2)} kWh ({formatNum(calculation.recommended_battery_ah, 0)} Ah)</strong></div>
                                                <div><span>Bank Voltage</span><strong>{calculation.battery_voltage} V</strong></div>
                                                <div><span>Brand / Model</span><strong>{calculation.calculation_summary?.selected_battery ? `${calculation.calculation_summary.selected_battery.brand ? calculation.calculation_summary.selected_battery.brand + " " : ""}${calculation.calculation_summary.selected_battery.model}` : "Not configured"}</strong></div>
                                                <div><span>Quantity</span><strong>{calculation.battery_quantity ?? "—"}</strong></div>
                                                <div><span>Unit Price</span><strong>{calculation.battery_unit_price !== null ? formatPKR(calculation.battery_unit_price) : "Not configured"}</strong></div>
                                                <div><span>Total Price</span><strong>{calculation.total_battery_cost !== null ? formatPKR(calculation.total_battery_cost) : "Not configured"}</strong></div>
                                            </div>
                                            {!calculation.total_battery_cost && (
                                                <div className="si-missing-card-body">
                                                    <p>Battery price not configured – contact administrator.</p>
                                                    {isAdmin && (
                                                        <button
                                                            type="button"
                                                            className="si-btn secondary no-print"
                                                            onClick={() =>
                                                                openCatalogForMissingItem("battery", {
                                                                    voltage: calculation.battery_voltage,
                                                                })
                                                            }
                                                        >
                                                            <RiAddLine /> Add Battery Model
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                            {calculation.calculation_summary?.battery_analysis?.reasoning && (
                                                <p className="si-equip-reason">{calculation.calculation_summary.battery_analysis.reasoning}</p>
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div className="si-metrics-row">
                                    <div className="si-metric">
                                        <span>Est. Daily Generation</span>
                                        <strong>{formatNum(calculation.estimated_daily_generation_kwh, 2)} kWh/day</strong>
                                    </div>
                                    <div className="si-metric">
                                        <span>Est. Monthly Generation</span>
                                        <strong>{formatNum(calculation.estimated_monthly_generation_kwh, 0)} kWh/mo</strong>
                                    </div>
                                    <div className="si-metric">
                                        <span>Est. Daily Consumption</span>
                                        <strong>{formatNum(calculation.daily_energy_kwh, 2)} kWh/day</strong>
                                    </div>
                                    <div className="si-metric">
                                        <span>Est. Monthly Consumption</span>
                                        <strong>{formatNum(calculation.monthly_energy_kwh, 0)} kWh/mo</strong>
                                    </div>
                                </div>

                                <h3 className="si-subheading">Estimated Cost Breakdown</h3>
                                <div className="si-table-wrap">
                                    <table className="si-table">
                                        <thead>
                                            <tr>
                                                <th>Equipment</th>
                                                <th className="num">Quantity</th>
                                                <th className="num">Unit Price</th>
                                                <th className="num">Total</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr>
                                                <td>{formatNum(calculation.panel_wattage, 0)}W Solar Panels</td>
                                                <td className="num">{calculation.panel_count}</td>
                                                <td className="num">{formatPKR(calculation.panel_unit_price)}</td>
                                                <td className="num">{formatPKR(calculation.total_panel_cost)}</td>
                                            </tr>
                                            <tr>
                                                <td>
                                                    {calculation.calculation_summary?.selected_inverter ? (
                                                        <>
                                                            Inverter: {calculation.calculation_summary.selected_inverter.brand ? `${calculation.calculation_summary.selected_inverter.brand} ` : ""}{calculation.calculation_summary.selected_inverter.model} ({formatNum(calculation.calculation_summary.selected_inverter.rated_capacity_w, 0)}W)
                                                            {calculation.calculation_summary.selected_inverter.phase_type && (
                                                                <div className="si-muted">{calculation.calculation_summary.selected_inverter.phase_type}</div>
                                                            )}
                                                        </>
                                                    ) : (
                                                        <>
                                                            Inverter ({formatNum(calculation.recommended_inverter_watts, 0)}W required)
                                                            <div className="si-muted">No matching inverter configured</div>
                                                        </>
                                                    )}
                                                </td>
                                                <td className="num">{calculation.calculation_summary?.selected_inverter ? 1 : "—"}</td>
                                                <td className="num">{formatPKR(calculation.inverter_unit_price)}</td>
                                                <td className="num">{formatPKR(calculation.total_inverter_cost)}</td>
                                            </tr>
                                            {calculation.battery_backup_required ? (
                                                <tr>
                                                    <td>
                                                        Battery Backup ({formatNum(calculation.recommended_battery_kwh, 2)} kWh recommended)
                                                        {calculation.calculation_summary?.selected_battery && (
                                                            <div className="si-muted">
                                                                {calculation.calculation_summary.selected_battery.brand ? `${calculation.calculation_summary.selected_battery.brand} ` : ""}{calculation.calculation_summary.selected_battery.model}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="num">{calculation.battery_quantity ?? "—"}</td>
                                                    <td className="num">
                                                        {calculation.battery_unit_price !== null
                                                            ? formatPKR(calculation.battery_unit_price)
                                                            : "Battery price not configured – contact administrator."}
                                                    </td>
                                                    <td className="num">
                                                        {calculation.total_battery_cost !== null
                                                            ? formatPKR(calculation.total_battery_cost)
                                                            : "Not configured"}
                                                    </td>
                                                </tr>
                                            ) : (
                                                <tr>
                                                    <td>Battery Backup</td>
                                                    <td className="num">0</td>
                                                    <td className="num">Excluded</td>
                                                    <td className="num">PKR 0</td>
                                                </tr>
                                            )}
                                            <tr>
                                                <td>Other Configured Equipment / Labour</td>
                                                <td className="num">{calculation.other_equipment_cost !== null ? 1 : 0}</td>
                                                <td className="num">{calculation.other_equipment_cost !== null ? formatPKR(calculation.other_equipment_cost) : "Not configured"}</td>
                                                <td className="num">{calculation.other_equipment_cost !== null ? formatPKR(calculation.other_equipment_cost) : "Excluded"}</td>
                                            </tr>
                                            <tr className="si-total-row">
                                                <td colSpan={3}>
                                                    {calculation.is_estimate_complete
                                                        ? "Total Estimated Installation Cost"
                                                        : "Incomplete Estimate — Final Total Pending Missing Prices"}
                                                </td>
                                                <td className="num">
                                                    {calculation.is_estimate_complete && calculation.estimated_total_cost !== null
                                                        ? formatPKR(calculation.estimated_total_cost)
                                                        : "Incomplete"}
                                                </td>
                                            </tr>
                                            {!calculation.is_estimate_complete && calculation.calculation_summary?.configured_subtotal && (
                                                <tr className="si-subtotal-row">
                                                    <td colSpan={3}>Subtotal of configured items only (excludes missing equipment prices above)</td>
                                                    <td className="num">{formatPKR(calculation.calculation_summary.configured_subtotal)}</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="si-disclaimer">
                                    <strong>Disclaimer:</strong> This is an initial solar system estimate based on the information provided. Final system design, equipment selection and installation cost should be confirmed through a professional site survey.
                                </div>
                            </div>
                        )}

                        {/* FOOTER NAV */}
                        <div className="si-step-footer no-print">
                            <button
                                type="button"
                                className="si-btn secondary"
                                disabled={step === 1}
                                onClick={() => setStep((s) => Math.max(1, s - 1))}
                            >
                                <RiArrowLeftLine /> Previous
                            </button>
                            {step === 6 && (
                                <button type="button" className="si-btn secondary" onClick={startNewEstimate}>
                                    <RiAddLine /> New Estimate
                                </button>
                            )}
                            {step < 6 && (
                                <button
                                    type="button"
                                    className="si-btn primary"
                                    onClick={handleNext}
                                    disabled={calculating}
                                >
                                    {calculating ? <RiLoader4Line className="si-spin" /> : null}
                                    {step === 5 ? "View Summary" : step === 4 ? "Calculate System" : "Next Step"}
                                    <RiArrowRightLine />
                                </button>
                            )}
                        </div>
                    </div>
                </>
            )}

            {/* SAVED ESTIMATES TAB */}
            {activeTab === "history" && (
                <div className="si-card">
                    <div className="si-section-row">
                        <div>
                            <h2>Saved Solar Installation Estimates</h2>
                            <p className="si-helper">
                                {isAdmin ? "Showing all customer estimates." : "Showing your saved estimates."}
                            </p>
                        </div>
                        <button type="button" className="si-btn primary" onClick={startNewEstimate}>
                            <RiAddLine /> New Estimate
                        </button>
                    </div>
                    {loadingRequests ? (
                        <div className="si-loading"><RiLoader4Line className="si-spin" /><span>Loading...</span></div>
                    ) : requests.length === 0 ? (
                        <div className="si-empty">No saved solar installation estimates yet.</div>
                    ) : (
                        <div className="si-table-wrap">
                            <table className="si-table">
                                <thead>
                                    <tr>
                                        <th>#</th>
                                        <th>Name</th>
                                        <th>City</th>
                                        <th>Panels</th>
                                        <th>Actual Capacity</th>
                                        <th>Inverter</th>
                                        <th>Est. Cost</th>
                                        <th>Status</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {requests.map((r) => (
                                        <tr key={r.id}>
                                            <td>{r.id}</td>
                                            <td>{r.customer_name}</td>
                                            <td>{r.city}</td>
                                            <td>{r.panel_count} × {formatNum(r.panel_wattage, 0)}W</td>
                                            <td>{formatNum(r.actual_panel_capacity_watts, 0)} W</td>
                                            <td>{formatNum(r.recommended_inverter_watts, 0)} W</td>
                                            <td>{r.estimated_total_cost !== null ? formatPKR(r.estimated_total_cost) : "Incomplete"}</td>
                                            <td>
                                                <span className={`si-badge ${r.is_estimate_complete ? "complete" : "incomplete"}`}>
                                                    {r.is_estimate_complete ? "Complete" : "Partial"}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="si-actions">
                                                    <button
                                                        type="button"
                                                        className="si-icon-btn"
                                                        title="Edit saved estimate"
                                                        disabled={loadingEditId === r.id}
                                                        onClick={() => handleLoadSavedRequest(r)}
                                                    >
                                                        {loadingEditId === r.id ? <RiLoader4Line className="si-spin" /> : <RiEditLine />}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="si-icon-btn"
                                                        title="Download PDF report"
                                                        onClick={() => handleDownloadPdf(r.id)}
                                                    >
                                                        <RiDownloadLine />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="si-icon-btn danger"
                                                        title="Delete saved estimate"
                                                        onClick={() => handleDeleteRequest(r.id)}
                                                    >
                                                        <RiDeleteBinLine />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* ADMIN EQUIPMENT & PRICING TAB */}
            {activeTab === "catalog" && isAdmin && (
                <div className="si-card">
                    <h2>System Calculation &amp; Pricing Settings</h2>
                    <p className="si-helper">
                        Configure default solar panel wattage, panel price, peak sun hours, efficiency, and optional equipment/labour costs.
                    </p>
                    <div className="si-grid-3">
                        {(config.settings_meta || []).map((meta) => (
                            <label className="si-field" key={meta.key}>
                                <span>{meta.label} {meta.unit ? `(${meta.unit})` : ""}</span>
                                <input
                                    type="number"
                                    step="any"
                                    value={settingsDraft[meta.key] ?? ""}
                                    placeholder="Not configured"
                                    onChange={(e) =>
                                        setSettingsDraft((prev) => ({
                                            ...prev,
                                            [meta.key]: e.target.value,
                                        }))
                                    }
                                />
                            </label>
                        ))}
                    </div>
                    <div style={{ marginTop: 14 }}>
                        <button type="button" className="si-btn primary" onClick={handleSaveSettings}>
                            <RiSaveLine /> Save Settings
                        </button>
                    </div>

                    <hr className="si-divider" />

                    <h2>Equipment Catalogue (Panels, Inverters, Batteries)</h2>
                    <p className="si-helper">
                        Leave Price (PKR) blank if a price is not yet finalized — the calculator will clearly mark it as not configured.
                    </p>
                    <form className="si-catalog-form" onSubmit={handleSaveCatalogItem}>
                        <div className="si-grid-3">
                            <label className="si-field">
                                <span>Category</span>
                                <select
                                    value={catalogForm.category}
                                    onChange={(e) => setCatalogForm((p) => ({ ...p, category: e.target.value }))}
                                >
                                    <option value="panel">Solar Panel</option>
                                    <option value="inverter">Inverter</option>
                                    <option value="battery">Battery</option>
                                    <option value="other">Other Equipment</option>
                                </select>
                            </label>
                            <label className="si-field">
                                <span>Brand</span>
                                <input
                                    type="text"
                                    value={catalogForm.brand}
                                    onChange={(e) => setCatalogForm((p) => ({ ...p, brand: e.target.value }))}
                                    placeholder="e.g. Jinko, Inverex"
                                />
                            </label>
                            <label className="si-field">
                                <span>Model *</span>
                                <input
                                    type="text"
                                    required
                                    value={catalogForm.model}
                                    onChange={(e) => setCatalogForm((p) => ({ ...p, model: e.target.value }))}
                                    placeholder="e.g. Nitrox 6kW Hybrid"
                                />
                            </label>
                            <label className="si-field">
                                <span>Rated Capacity (W)</span>
                                <input
                                    type="number"
                                    value={catalogForm.rated_capacity_w}
                                    onChange={(e) => setCatalogForm((p) => ({ ...p, rated_capacity_w: e.target.value }))}
                                    placeholder="e.g. 585 or 3500"
                                />
                            </label>
                            <label className="si-field">
                                <span>Price (PKR)</span>
                                <input
                                    type="number"
                                    value={catalogForm.price_pkr}
                                    onChange={(e) => setCatalogForm((p) => ({ ...p, price_pkr: e.target.value }))}
                                    placeholder="Blank = not configured"
                                />
                            </label>
                            <label className="si-field">
                                <span>Phase / Type</span>
                                <input
                                    type="text"
                                    value={catalogForm.phase_type}
                                    onChange={(e) => setCatalogForm((p) => ({ ...p, phase_type: e.target.value }))}
                                    placeholder="e.g. Single Phase / Hybrid"
                                />
                            </label>
                            {catalogForm.category === "battery" && (
                                <>
                                    <label className="si-field">
                                        <span>Voltage (V)</span>
                                        <input
                                            type="number"
                                            value={catalogForm.voltage}
                                            onChange={(e) => setCatalogForm((p) => ({ ...p, voltage: e.target.value }))}
                                        />
                                    </label>
                                    <label className="si-field">
                                        <span>Capacity (Ah)</span>
                                        <input
                                            type="number"
                                            value={catalogForm.capacity_ah}
                                            onChange={(e) => setCatalogForm((p) => ({ ...p, capacity_ah: e.target.value }))}
                                        />
                                    </label>
                                    <label className="si-field">
                                        <span>Capacity (kWh)</span>
                                        <input
                                            type="number"
                                            step="0.01"
                                            value={catalogForm.capacity_kwh}
                                            onChange={(e) => setCatalogForm((p) => ({ ...p, capacity_kwh: e.target.value }))}
                                        />
                                    </label>
                                </>
                            )}
                            {catalogForm.category === "inverter" && (
                                <label className="si-field">
                                    <span>Max Solar Input (W)</span>
                                    <input
                                        type="number"
                                        value={catalogForm.supported_solar_input_w}
                                        onChange={(e) => setCatalogForm((p) => ({ ...p, supported_solar_input_w: e.target.value }))}
                                    />
                                </label>
                            )}
                        </div>
                        <div className="si-catalog-checks">
                            <label><input type="checkbox" checked={catalogForm.is_available} onChange={(e) => setCatalogForm((p) => ({ ...p, is_available: e.target.checked }))} /> Available</label>
                            <label><input type="checkbox" checked={catalogForm.is_default} onChange={(e) => setCatalogForm((p) => ({ ...p, is_default: e.target.checked }))} /> Set as Default</label>
                        </div>
                        <div className="si-summary-actions">
                            <button type="submit" className="si-btn primary">
                                <RiSaveLine /> {editingCatalogId ? "Update Item" : "Add Catalogue Item"}
                            </button>
                            {editingCatalogId && (
                                <button type="button" className="si-btn secondary" onClick={() => setEditingCatalogId(null)}>
                                    Cancel
                                </button>
                            )}
                        </div>
                    </form>

                    <div className="si-filter-pills">
                        {["all", "panel", "inverter", "battery", "other"].map((cat) => (
                            <button
                                key={cat}
                                type="button"
                                className={catalogFilter === cat ? "active" : ""}
                                onClick={() => setCatalogFilter(cat)}
                            >
                                {cat === "all" ? "All" : cat.charAt(0).toUpperCase() + cat.slice(1) + (cat === "battery" ? "" : "s")}
                            </button>
                        ))}
                    </div>

                    <div className="si-table-wrap" style={{ marginTop: 12 }}>
                        <table className="si-table">
                            <thead>
                                <tr>
                                    <th>Category</th>
                                    <th>Brand</th>
                                    <th>Model</th>
                                    <th>Capacity</th>
                                    <th>Solar Input / Phase</th>
                                    <th>Price</th>
                                    <th>Default</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCatalogItems.map((item) => (
                                    <tr key={item.id}>
                                        <td>{item.category}</td>
                                        <td>{item.brand || "—"}</td>
                                        <td>{item.model}</td>
                                        <td>
                                            {item.rated_capacity_w ? `${formatNum(item.rated_capacity_w, 0)} W` : ""}
                                            {item.capacity_kwh ? ` ${formatNum(item.capacity_kwh, 2)} kWh` : ""}
                                            {item.capacity_ah ? ` (${formatNum(item.capacity_ah, 0)} Ah)` : ""}
                                            {item.voltage ? ` @ ${formatNum(item.voltage, 0)}V` : ""}
                                        </td>
                                        <td>
                                            {item.supported_solar_input_w ? `Max ${formatNum(item.supported_solar_input_w, 0)} W` : ""}
                                            {item.phase_type ? ` ${item.phase_type}` : ""}
                                            {!item.supported_solar_input_w && !item.phase_type ? "—" : ""}
                                        </td>
                                        <td>{formatPKR(item.price_pkr)}</td>
                                        <td>{item.is_default ? "Yes" : "No"}</td>
                                        <td>
                                            <div className="si-actions">
                                                <button type="button" className="si-icon-btn" onClick={() => handleEditCatalogItem(item)}>
                                                    <RiEditLine />
                                                </button>
                                                <button type="button" className="si-icon-btn danger" onClick={() => handleDeleteCatalogItem(item.id)}>
                                                    <RiDeleteBinLine />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {loadingConfig && <div className="si-muted" style={{ marginTop: 8 }}>Syncing pricing configuration...</div>}
        </div>
    );
}

export default SolarInstallation;
