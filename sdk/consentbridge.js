/*!
 * ConsentBridge Embeddable Consent Widget SDK v1.0.0
 * Zero-dependency browser widget with Shadow DOM style isolation.
 */
(function (global) {
  "use strict";

  var state = {
    config: null,
    options: null,
    hostEl: null,
    shadow: null,
    isOpen: false,
    decisions: {},
    saving: false,
    statusMessage: "",
    errorMessage: "",
  };

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatBasisLabel(basis) {
    var map = {
      consent: "Consent",
      contract: "Contractual Necessity",
      legal_obligation: "Legal Obligation",
      legitimate_interest: "Legitimate Interest",
    };
    return map[basis] || basis;
  }

  function ensureHost() {
    if (state.hostEl && document.body.contains(state.hostEl)) {
      return;
    }
    var host = document.createElement("div");
    host.id = "consentbridge-widget-root";
    document.body.appendChild(host);
    state.hostEl = host;
    state.shadow = host.attachShadow({ mode: "open" });
  }

  function render() {
    ensureHost();
    var cfg = state.config;
    var opts = state.options || {};

    var styles = [
      ":host { all: initial; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f172a; }",
      "* { box-sizing: border-box; }",
      ".cb-launcher { position: fixed; bottom: 20px; right: 20px; z-index: 2147483000; background: #0f172a; color: #ffffff; border: 1px solid #1e293b; border-radius: 6px; padding: 10px 14px; font-size: 13px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.18); }",
      ".cb-launcher:hover { background: #1e293b; }",
      ".cb-dot { width: 8px; height: 8px; border-radius: 999px; background: #0d9488; display: inline-block; }",
      ".cb-backdrop { position: fixed; inset: 0; z-index: 2147483001; background: rgba(15, 23, 42, 0.56); display: flex; align-items: center; justify-content: center; padding: 16px; }",
      ".cb-modal { width: 100%; max-width: 640px; max-height: 90vh; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 6px; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 20px 45px rgba(15, 23, 42, 0.25); }",
      ".cb-header { padding: 18px 20px; border-bottom: 1px solid #e2e8f0; background: #0f172a; color: #ffffff; display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }",
      ".cb-title { margin: 0; font-size: 16px; font-weight: 600; line-height: 1.35; }",
      ".cb-subtitle { margin: 4px 0 0; font-size: 12px; color: #cbd5e1; }",
      ".cb-badges { display: flex; align-items: center; gap: 6px; margin-top: 8px; flex-wrap: wrap; }",
      ".cb-badge { font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.08); color: #e2e8f0; }",
      ".cb-badge-demo { background: #fef3c7; color: #92400e; border-color: #fcd34d; }",
      ".cb-close { background: transparent; border: 1px solid rgba(255,255,255,0.25); color: #ffffff; border-radius: 6px; width: 30px; height: 30px; cursor: pointer; font-size: 16px; line-height: 1; }",
      ".cb-body { padding: 18px 20px; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; }",
      ".cb-notice-box { padding: 12px 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; font-size: 13px; color: #334155; line-height: 1.5; }",
      ".cb-identity { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }",
      ".cb-field label { display: block; font-size: 12px; font-weight: 600; color: #334155; margin-bottom: 4px; }",
      ".cb-field input { width: 100%; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 13px; color: #0f172a; }",
      ".cb-purpose { border: 1px solid #e2e8f0; border-radius: 6px; padding: 14px; background: #ffffff; }",
      ".cb-purpose-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }",
      ".cb-purpose-title { font-size: 14px; font-weight: 600; color: #0f172a; margin: 0; }",
      ".cb-purpose-desc { font-size: 13px; color: #475569; margin: 6px 0 8px; line-height: 1.45; }",
      ".cb-meta { display: flex; flex-wrap: wrap; gap: 6px; font-size: 11px; color: #475569; }",
      ".cb-chip { background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 6px; padding: 2px 7px; }",
      ".cb-chip-basis { background: #eff6ff; border-color: #bfdbfe; color: #1d4ed8; font-weight: 600; }",
      ".cb-chip-info { background: #f0fdfa; border-color: #99f6e4; color: #0f766e; font-weight: 600; }",
      ".cb-toggle { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; cursor: pointer; user-select: none; white-space: nowrap; }",
      ".cb-toggle input { width: 16px; height: 16px; accent-color: #1d4ed8; cursor: pointer; }",
      ".cb-alert { padding: 10px 12px; border-radius: 6px; font-size: 13px; }",
      ".cb-alert-ok { background: #f0fdfa; border: 1px solid #99f6e4; color: #0f766e; }",
      ".cb-alert-err { background: #fef2f2; border: 1px solid #fecaca; color: #b91c1c; }",
      ".cb-footer { padding: 14px 20px; border-top: 1px solid #e2e8f0; background: #f8fafc; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; }",
      ".cb-actions { display: flex; gap: 8px; flex-wrap: wrap; }",
      ".cb-btn { padding: 8px 13px; border-radius: 6px; font-size: 13px; font-weight: 600; cursor: pointer; border: 1px solid #cbd5e1; background: #ffffff; color: #0f172a; }",
      ".cb-btn:hover { background: #f1f5f9; }",
      ".cb-btn-primary { background: #1d4ed8; border-color: #1d4ed8; color: #ffffff; }",
      ".cb-btn-primary:hover { background: #1e40af; }",
      ".cb-btn:disabled { opacity: 0.6; cursor: not-allowed; }",
      ".cb-portal-link { font-size: 12px; color: #1d4ed8; text-decoration: none; font-weight: 500; }",
      "@media (max-width: 560px) { .cb-identity { grid-template-columns: 1fr; } }",
    ].join("\n");

    var html = "<style>" + styles + "</style>";

    html +=
      '<button type="button" class="cb-launcher" id="cb-open-btn">' +
      '<span class="cb-dot"></span>Privacy Preferences' +
      "</button>";

    if (state.isOpen && cfg) {
      var purposesHtml = (cfg.purposes || [])
        .map(function (p) {
          var cats = (p.data_categories || [])
            .map(function (c) {
              return '<span class="cb-chip">' + escapeHtml(c) + "</span>";
            })
            .join("");
          var controlHtml = "";
          if (p.requires_choice) {
            var checked = state.decisions[p.code] === "granted";
            controlHtml =
              '<label class="cb-toggle">' +
              '<input type="checkbox" data-purpose-code="' +
              escapeHtml(p.code) +
              '" ' +
              (checked ? "checked" : "") +
              " />" +
              "<span>" +
              (checked ? "Granted" : "Refused") +
              "</span>" +
              "</label>";
          } else {
            controlHtml =
              '<span class="cb-chip cb-chip-info">Informational only (' +
              escapeHtml(formatBasisLabel(p.legal_basis)) +
              ")</span>";
          }

          return (
            '<div class="cb-purpose">' +
            '<div class="cb-purpose-top">' +
            '<h4 class="cb-purpose-title">' +
            escapeHtml(p.title) +
            "</h4>" +
            controlHtml +
            "</div>" +
            '<p class="cb-purpose-desc">' +
            escapeHtml(p.description) +
            "</p>" +
            '<div class="cb-meta">' +
            '<span class="cb-chip cb-chip-basis">' +
            escapeHtml(formatBasisLabel(p.legal_basis)) +
            "</span>" +
            '<span class="cb-chip">Retention: ' +
            escapeHtml(p.retention_days) +
            " days</span>" +
            cats +
            "</div>" +
            "</div>"
          );
        })
        .join("");

      var demoBadge = cfg.company.is_demo
        ? '<span class="cb-badge cb-badge-demo">Demo data</span>'
        : "";
      var statusBanner = state.statusMessage
        ? '<div class="cb-alert cb-alert-ok">' + escapeHtml(state.statusMessage) + "</div>"
        : "";
      var errorBanner = state.errorMessage
        ? '<div class="cb-alert cb-alert-err">' + escapeHtml(state.errorMessage) + "</div>"
        : "";
      var portalHref = (opts.portalUrl || "http://localhost:3000/portal") + "?company=" + encodeURIComponent(cfg.company.slug);

      html +=
        '<div class="cb-backdrop" id="cb-backdrop">' +
        '<div class="cb-modal" role="dialog" aria-modal="true" aria-label="Privacy Preferences">' +
        '<div class="cb-header">' +
        "<div>" +
        '<h3 class="cb-title">' +
        escapeHtml(cfg.company.name) +
        " — " +
        escapeHtml(cfg.notice.title) +
        "</h3>" +
        '<p class="cb-subtitle">DPO Contact: ' +
        escapeHtml(cfg.company.dpo_email || "privacy@organization") +
        "</p>" +
        '<div class="cb-badges">' +
        '<span class="cb-badge">Notice v' +
        escapeHtml(cfg.notice.version_number) +
        "</span>" +
        demoBadge +
        "</div>" +
        "</div>" +
        '<button type="button" class="cb-close" id="cb-close-btn" aria-label="Close">&times;</button>' +
        "</div>" +
        '<div class="cb-body">' +
        statusBanner +
        errorBanner +
        '<div class="cb-notice-box">' +
        "<strong>" +
        escapeHtml(cfg.notice.summary) +
        "</strong><br/>" +
        escapeHtml(cfg.notice.body) +
        "</div>" +
        '<div class="cb-identity">' +
        '<div class="cb-field">' +
        "<label>Customer Reference</label>" +
        '<input id="cb-ext-ref" type="text" value="' +
        escapeHtml(opts.externalRef || "") +
        '" placeholder="e.g. CUST-1001" />' +
        "</div>" +
        '<div class="cb-field">' +
        "<label>Email Address</label>" +
        '<input id="cb-email" type="email" value="' +
        escapeHtml(opts.email || "") +
        '" placeholder="you@example.com" />' +
        "</div>" +
        "</div>" +
        purposesHtml +
        "</div>" +
        '<div class="cb-footer">' +
        '<a class="cb-portal-link" href="' +
        escapeHtml(portalHref) +
        '" target="_blank" rel="noopener">Manage in Data Principal Portal &rarr;</a>' +
        '<div class="cb-actions">' +
        '<button type="button" class="cb-btn" id="cb-refuse-all" ' +
        (state.saving ? "disabled" : "") +
        ">Refuse Optional</button>" +
        '<button type="button" class="cb-btn" id="cb-accept-all" ' +
        (state.saving ? "disabled" : "") +
        ">Accept Optional</button>" +
        '<button type="button" class="cb-btn cb-btn-primary" id="cb-save-btn" ' +
        (state.saving ? "disabled" : "") +
        ">" +
        (state.saving ? "Saving..." : "Save Preferences") +
        "</button>" +
        "</div>" +
        "</div>" +
        "</div>" +
        "</div>";
    }

    state.shadow.innerHTML = html;

    var openBtn = state.shadow.getElementById("cb-open-btn");
    if (openBtn) {
      openBtn.addEventListener("click", function () {
        ConsentBridge.open();
      });
    }
    var closeBtn = state.shadow.getElementById("cb-close-btn");
    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        ConsentBridge.close();
      });
    }

    var checkboxes = state.shadow.querySelectorAll("input[data-purpose-code]");
    checkboxes.forEach(function (cb) {
      cb.addEventListener("change", function (e) {
        var code = e.target.getAttribute("data-purpose-code");
        state.decisions[code] = e.target.checked ? "granted" : "refused";
        render();
      });
    });

    var extInput = state.shadow.getElementById("cb-ext-ref");
    if (extInput) {
      extInput.addEventListener("input", function (e) {
        state.options.externalRef = e.target.value;
      });
    }
    var emailInput = state.shadow.getElementById("cb-email");
    if (emailInput) {
      emailInput.addEventListener("input", function (e) {
        state.options.email = e.target.value;
      });
    }

    var refuseBtn = state.shadow.getElementById("cb-refuse-all");
    if (refuseBtn) {
      refuseBtn.addEventListener("click", function () {
        setAllOptional("refused");
        submitDecisions();
      });
    }
    var acceptBtn = state.shadow.getElementById("cb-accept-all");
    if (acceptBtn) {
      acceptBtn.addEventListener("click", function () {
        setAllOptional("granted");
        submitDecisions();
      });
    }
    var saveBtn = state.shadow.getElementById("cb-save-btn");
    if (saveBtn) {
      saveBtn.addEventListener("click", function () {
        submitDecisions();
      });
    }
  }

  function setAllOptional(statusValue) {
    if (!state.config) return;
    (state.config.purposes || []).forEach(function (p) {
      if (p.requires_choice) {
        state.decisions[p.code] = statusValue;
      }
    });
    render();
  }

  function submitDecisions() {
    if (!state.config || !state.options) return;
    var extRef = (state.options.externalRef || "").trim();
    var email = (state.options.email || "").trim();
    if (!extRef || !email) {
      state.errorMessage = "Please enter both Customer Reference and Email Address.";
      render();
      return;
    }

    var decisionsPayload = (state.config.purposes || [])
      .filter(function (p) {
        return p.requires_choice;
      })
      .map(function (p) {
        return {
          purpose_code: p.code,
          status: state.decisions[p.code] === "granted" ? "granted" : "refused",
        };
      });

    state.saving = true;
    state.errorMessage = "";
    state.statusMessage = "";
    render();

    var apiBase = (state.options.apiBaseUrl || "http://localhost:8000/api/v1").replace(/\/$/, "");
    fetch(apiBase + "/public/consents/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-ConsentBridge-Key": state.options.publishableKey,
      },
      body: JSON.stringify({
        external_ref: extRef,
        email: email,
        full_name: state.options.fullName || "",
        notice_version_id: state.config.notice.id,
        decisions: decisionsPayload,
      }),
    })
      .then(function (resp) {
        return resp.json().then(function (body) {
          if (!resp.ok) {
            throw new Error(body.detail || "Unable to save consent preferences.");
          }
          return body;
        });
      })
      .then(function (result) {
        state.saving = false;
        state.statusMessage =
          "Preferences recorded under Notice v" + result.notice_version_number + " with timestamp.";
        render();
        if (typeof state.options.onSaved === "function") {
          state.options.onSaved(result);
        }
      })
      .catch(function (err) {
        state.saving = false;
        state.errorMessage = err.message || "Network error saving consent.";
        render();
      });
  }

  function loadConfig() {
    var opts = state.options;
    var apiBase = (opts.apiBaseUrl || "http://localhost:8000/api/v1").replace(/\/$/, "");
    var qs = "key=" + encodeURIComponent(opts.publishableKey);
    if (opts.externalRef) {
      qs += "&external_ref=" + encodeURIComponent(opts.externalRef);
    }
    return fetch(apiBase + "/public/widget-config/?" + qs, {
      headers: {
        "X-ConsentBridge-Key": opts.publishableKey,
      },
    })
      .then(function (resp) {
        return resp.json().then(function (body) {
          if (!resp.ok) {
            throw new Error(body.detail || "Failed to load ConsentBridge configuration.");
          }
          return body;
        });
      })
      .then(function (cfg) {
        state.config = cfg;
        state.decisions = {};
        (cfg.purposes || []).forEach(function (p) {
          if (p.requires_choice) {
            var existing = cfg.existing_decisions && cfg.existing_decisions[p.code];
            state.decisions[p.code] = existing && existing.status === "granted" ? "granted" : "refused";
          }
        });
        render();
        return cfg;
      });
  }

  var ConsentBridge = {
    init: function (options) {
      if (!options || !options.publishableKey) {
        throw new Error("ConsentBridge.init requires a publishableKey.");
      }
      state.options = Object.assign(
        {
          apiBaseUrl: "http://localhost:8000/api/v1",
          portalUrl: "http://localhost:3000/portal",
          externalRef: "",
          email: "",
          fullName: "",
          autoOpen: false,
        },
        options
      );
      state.statusMessage = "";
      state.errorMessage = "";
      state.isOpen = Boolean(state.options.autoOpen);
      render();
      return loadConfig();
    },
    open: function () {
      state.isOpen = true;
      state.statusMessage = "";
      state.errorMessage = "";
      if (!state.config && state.options) {
        loadConfig().then(render);
      } else {
        render();
      }
    },
    close: function () {
      state.isOpen = false;
      render();
    },
  };

  global.ConsentBridge = ConsentBridge;
})(window);
