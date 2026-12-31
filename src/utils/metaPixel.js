// Safe Meta Pixel helper for Dreamwed Stories (Pixel ID initialized in index.html)

export const parseInrValue = (value) => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const num = parseInt(String(value || "").replace(/[^0-9]/g, ""), 10);
  return Number.isFinite(num) && num > 0 ? num : 0;
};

const safeFbq = (method, eventName, params) => {
  try {
    if (typeof window !== "undefined" && typeof window.fbq === "function") {
      if (params && Object.keys(params).length > 0) {
        window.fbq(method, eventName, params);
      } else {
        window.fbq(method, eventName);
      }
    }
  } catch {
    // Ignore errors when ad blockers block fbevents.js
  }
};

export const trackPageView = () => {
  safeFbq("track", "PageView");
};

export const trackViewContent = ({ name, category = "Wedding Package", value = 0, contentId = "" } = {}) => {
  const numValue = parseInrValue(value);
  const payload = {
    content_name: name || "Wedding Package",
    content_category: category,
    content_type: "product",
    currency: "INR"
  };
  if (contentId) payload.content_ids = [String(contentId)];
  if (numValue > 0) payload.value = numValue;
  safeFbq("track", "ViewContent", payload);
};

export const trackLead = ({ name, category = "Wedding Package", value = 0, contentId = "", source = "" } = {}) => {
  const numValue = parseInrValue(value);
  const payload = {
    content_name: name || "Wedding Inquiry",
    content_category: category,
    currency: "INR"
  };
  if (contentId) payload.content_ids = [String(contentId)];
  if (numValue > 0) payload.value = numValue;
  if (source) payload.status = source;
  safeFbq("track", "Lead", payload);
};

export const trackContact = ({ name, category = "Wedding Package", value = 0, source = "" } = {}) => {
  const numValue = parseInrValue(value);
  const payload = {
    content_name: name || "WhatsApp Share",
    content_category: category,
    currency: "INR"
  };
  if (numValue > 0) payload.value = numValue;
  if (source) payload.status = source;
  safeFbq("track", "Contact", payload);
};
