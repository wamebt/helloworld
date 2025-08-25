const express = require("express");
const bodyParser = require("body-parser");
const axios = require("axios");
const {
  registerMediator,
  activateHeartbeat,
  fetchConfig,
} = require("openhim-mediator-utils");
const config = require("config");

// Allow config to be updated from the OpenHIM Console and make the updates accessible.
let mediatorConfig = {};

// MFL API Configuration
const MFL_API_CONFIG = {
  baseURL: "https://mfldit.gov.org.bw/api/v1/mfl/fhir/bundle",
  endpoints: {
    locations: "/location",
    facilities: "/facility",
    organizations: "/organization",
    healthcareservices: "/health-care-service",
  },
};

/**
 * Fetches data from the MFL API and formats the response
 * @param {string} endpoint - The API endpoint to fetch from
 * @param {string} resourceName - Human-readable name for the resource being fetched
 * @returns {Promise<Object>} Formatted OpenHIM response object
 */
async function fetchMFLData(endpoint, resourceName) {
  try {
    const url = `${MFL_API_CONFIG.baseURL}${endpoint}`;
    console.log(`Fetching ${resourceName} from: ${url}`);

    const response = await axios.get(url);

    return buildReturnObject(
      config.mediator.urn,
      "Successful",
      200,
      response.data
    );
  } catch (error) {
    console.error(`Failed to fetch ${resourceName}:`, error);

    return buildReturnObject(config.mediator.urn, "Failed", 500, {
      error: `Failed to fetch ${resourceName}`,
      details: error.message,
    });
  }
}

/**
 * Builds a standardized OpenHIM response object with proper structure and metadata.
 * @param {string} urn - The mediator URN identifier
 * @param {string} status - The status description (e.g., 'Successful', 'Failed')
 * @param {number} statusCode - The HTTP status code
 * @param {any} responseBody - The response data to be sent
 * @returns {Object} Formatted OpenHIM response object with URN, status, and properties
 */
function buildReturnObject(urn, status, statusCode, responseBody) {
  var response = {
    status: statusCode,
    headers: { "content-type": "application/json" },
    body: responseBody,
    timestamp: new Date().getTime(),
  };
  return {
    "x-mediator-urn": urn,
    status,
    response,
    properties: { property: "Primary Route" },
  };
}

const app = express();
app.use(bodyParser.json());

app.get("/locations", async (req, res) => {
  const returnObject = await fetchMFLData(
    MFL_API_CONFIG.endpoints.locations,
    "locations"
  );

  if (returnObject.status === "Failed") {
    res.status(500).send(returnObject);
  } else {
    res.send(returnObject);
  }
});

app.get("/facilities", async (req, res) => {
  const returnObject = await fetchMFLData(
    MFL_API_CONFIG.endpoints.facilities,
    "facilities"
  );

  if (returnObject.status === "Failed") {
    res.status(500).send(returnObject);
  } else {
    res.send(returnObject);
  }
});

app.get("/organizations", async (req, res) => {
  const returnObject = await fetchMFLData(
    MFL_API_CONFIG.endpoints.organizations,
    "organizations"
  );

  if (returnObject.status === "Failed") {
    res.status(500).send(returnObject);
  } else {
    res.send(returnObject);
  }
});

app.get("/healthcareservices", async (req, res) => {
  const returnObject = await fetchMFLData(
    MFL_API_CONFIG.endpoints.healthcareservices,
    "healthcareservices"
  );

  if (returnObject.status === "Failed") {
    res.status(500).send(returnObject);
  } else {
    res.send(returnObject);
  }
});

// Catch-all route to show available endpoints
app.all("*", (_req, res) => {
  res.send(`
    MFL Mediator is running! 
    
    Available endpoints:
    - /locations - Get all locations from MFL API
    - /facilities - Get all facilities from MFL API  
    - /organizations - Get all organizations from MFL API
    - /healthcareservices - Get all health care services from MFL API 
    Base URL: ${MFL_API_CONFIG.baseURL}
  `);
});

app.listen(3001, () => {
  console.log("MFL Mediator listening on port 3001...");

  mediatorSetup();
});

/**
 * Sets up the OpenHIM mediator registration, configuration fetching, and heartbeat monitoring.
 * This function handles the complete lifecycle of mediator integration with OpenHIM.
 */
const mediatorSetup = () => {
  console.log("Starting mediator setup...");

  registerMediator(config.openhim, config.mediator, (err) => {
    if (err) {
      console.error("Mediator registration error details:", err);
      console.warn(`Failed to register mediator. Check your Config. ${err}`);
      console.log("Starting mediator without OpenHIM registration...");
      return;
    }

    console.log("Successfully registered mediator!");

    fetchConfig(config.openhim, (err, initialConfig) => {
      if (err) {
        console.warn(`Failed to fetch initial config. ${err}`);
        console.log(err);
        return;
      }

      console.log("Initial Config: ", JSON.stringify(initialConfig));

      // Add initial config values
      mediatorConfig = initialConfig;

      const emitter = activateHeartbeat(config.openhim);
      emitter.on("error", (err) => {
        console.error(`Heartbeat failed: ${err}`);
      });

      emitter.on("config", (newConfig) => {
        console.log("Received updated config:", JSON.stringify(newConfig));

        // Update config for mediator
        mediatorConfig = newConfig;
      });
    });
  });
};
