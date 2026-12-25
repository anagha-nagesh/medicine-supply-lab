# Medicine Supply Lab

Modeling the intersection of pharmaceutical supply resilience, demand planning, and public policy.

An educational simulation and portfolio project by Anagha Nagesh. It is not a clinical decision tool or a procurement system.

**Live site:** https://YOUR-USERNAME.github.io/medicine-supply-lab/

## Research question

How can demand planning, procurement strategy, and public policy reduce vulnerability to essential medicine shortages?

## What it does

- **Shortage Intelligence:** import openFDA drug shortage records (JSON, CSV or zip), filter them and view status, reasons and dates
- **Demand & Inventory Planner:** 12-month projection with demand shocks, supply disruptions, safety stock and reorder point
- **Supply Resilience Simulator:** compare a baseline with buffer inventory, dual sourcing and resilience-based contracts
- **Policy & Regulatory Analysis:** Medicare Part B ASP, Medicaid Federal Upper Limits, FDA's role and the Strategic National Stockpile
- **Research & Executive Brief:** a structured report and a PDF brief generated from the current scenario

## Method

| Element | Approach |
|---|---|
| Demand | base x trend x seasonal factor x shock factor x variation |
| Inventory | Monthly periodic review, order up to lead time + review period demand + safety stock |
| Unmet demand | Lost by default, or backordered |
| Safety stock | z x monthly standard deviation x square root of protection months, or a manual value |
| Reorder point | Expected demand during lead time + safety stock |
| Concentration | HHI on a 0 to 10,000 scale, separately for finished-dose and ingredient (API) suppliers |
| Total cost | Procurement + holding + sourcing + disruption proxy + reserve expiry + policy incentives |

## Data and limitations

- The built-in records, companies, shares and costs are **fictional**.
- FDA shortage records do not include monthly demand, inventory, capacity, market shares or ingredient sources. Those inputs are assumptions.
- Policy effects, such as a contract improving fill rates, are user-set assumptions. The model does not prove them.
- Results that show cost savings depend on the assumed cost per unmet unit.
- Shortages do not change later demand: hoarding and substitution are not modeled.
- Simulated stockout dates are not forecasts of real shortages.

## Sources

- [openFDA Drug Shortages](https://open.fda.gov/apis/drug/drugshortages/)
- [FDA Drug Shortages Task Force report](https://www.fda.gov/drugs/drug-shortages/report-drug-shortages-root-causes-and-potential-solutions)
- [FDA's role in the supply chain](https://www.fda.gov/emergency-preparedness-and-response/supply-chain/supply-chain-fdas-role)
- [CMS Part B drug payment](https://www.cms.gov/cms-guide-medical-technology-companies-and-other-interested-parties/payment/part-b-drugs)
- [Medicaid Federal Upper Limit](https://www.medicaid.gov/medicaid/prescription-drugs/federal-upper-limit)
- [42 U.S.C. 247d-6b](https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title42-section247d-6b)

## Project structure

    index.html               page shell
    css/styles.css           visual design
    js/model.js              calculations and data import
    js/data.js               fictional demonstration data
    js/ui.js                 shared components and charts
    js/brief.js              brief generation and PDF export
    js/pages-operations.js   overview, shortage, planner and simulator pages
    js/pages-policy.js       policy, report, brief and app shell
    tests/model.test.js      model checks

## Run it

Open `index.html` in a browser. There is no build step. An internet connection is needed to load React, htm, jsPDF and JSZip.

To run the tests (requires Node.js):

    node tests/model.test.js

## Credits

Built with AI assistance (Claude).
