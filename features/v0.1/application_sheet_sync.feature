@v0.1 @api
Feature: Copy applications to Google Sheets
  Background:
    Given the connected Job Scan spreadsheet has an application tab configured
    And CareerLedger can edit that spreadsheet

  Scenario: Add a new application to the sheet
    When I add an application from the form, the browser extension, a confirmed Gmail update, or an import
    Then a row for it appears in the application tab within a few seconds
    And the row shows its company, job title, status, location, source, job URL, applied date, and the date it was added
    And my other spreadsheet tabs are unchanged

  Scenario: Create the application tab when it is missing
    Given the spreadsheet has no application tab yet
    When the first application is copied
    Then the tab is created with a header row before the application row

  Scenario: Copy the applications I already have
    Given I have applications that are not in the sheet
    When I run the sheet sync command
    Then each of my missing applications is added, oldest first
    When I run it again
    Then no duplicate rows are added

  Scenario: Sync when the backend starts and then daily
    Given the backend has just started
    Then a full sync runs right away
    And another full sync runs every 24 hours after that
    And adding an application or changing a status in CareerLedger also runs a sync

  Scenario: Keep my application when Google Sheets is unavailable
    Given Google Sheets cannot be reached or does not allow edits
    When I add an application
    Then the application is still saved in CareerLedger
    And it is added to the sheet by the next successful sync

  Scenario: Keep other people's applications out of the sheet
    Given another account or a shared team workspace adds an application
    Then it is not written to the sheet

  Scenario: Update an application by changing its status in the sheet
    Given my application is in the application tab with status "APPLIED"
    When I change its Status cell to "Rejected"
    And the next sync runs
    Then the application's status in CareerLedger is "REJECTED"
    And its timeline shows the status change as made in Google Sheets

  Scenario: Update the sheet when I change a status in CareerLedger
    Given my application's row in the sheet shows "APPLIED"
    When I change the application's status to "INTERVIEW" in CareerLedger
    Then within a few seconds its Status cell shows "INTERVIEW"
    And the application stays "INTERVIEW" after later syncs

  Scenario: Keep the newer CareerLedger status when both sides changed
    Given my application's row and the application both showed "APPLIED" at the last sync
    When I change its Status cell to "OFFER"
    And before the next sync I change the application to "INTERVIEW" in CareerLedger
    Then after the sync both show "INTERVIEW"

  Scenario: Repair status values CareerLedger does not use
    When I type a blank value or a word that is not one of the eight statuses in a Status cell
    Then the application's status does not change
    And the cell is replaced with the application's status

  Scenario: Write values as plain text
    Given an application's company or job title starts with "="
    When it is copied to the sheet
    Then the sheet shows the text exactly and does not run it as a formula
