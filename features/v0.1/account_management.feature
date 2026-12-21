Feature: Account management
  Scenario: Open the profile from the sidebar
    Given I am signed in
    When I choose my name at the bottom of the navigation
    Then my profile opens
    And my name is marked as the current page

  Scenario: View the profile summary
    Given I am signed in
    When I open my profile
    Then I see my display name, username, email, and whether my email is verified
    And I see which sign-in methods are enabled for my account

  Scenario: See a summary of my search on the profile
    Given I am signed in with tracked applications
    When I open my profile
    Then I see how many applications are tracked, in progress, interviewing, and offered
    And I can open the dashboard from the summary

  Scenario: Invite a user with no applications to add one
    Given I am signed in with no applications
    When I open my profile
    Then I am invited to add my first application

  Scenario: Keep profile settings usable when the search summary fails
    Given the search summary cannot be loaded
    When I open my profile
    Then I am told the summary is unavailable
    And I can still edit my display name

  Scenario: Update the profile display name
    Given I am signed in
    When I save a valid display name on my profile
    Then my updated profile is displayed

  Scenario: Save is only offered after a change
    Given I am signed in
    When I open my profile without editing my display name
    Then saving my profile is unavailable

  Scenario: Discard an unsaved display name
    Given I have edited my display name without saving
    When I discard my changes
    Then my saved display name is shown again

  Scenario: Reject an invalid display name
    When I save a display name shorter than 2 characters
    Then I see a validation error
    And my profile is not changed

  Scenario: Permanently delete a password account
    Given I am signed in with a password account
    When I choose to delete my account
    Then I am asked to confirm in a dialog that lists what will be removed
    When I confirm my exact email and current password
    Then my account and owned database records are deleted
    And my sessions are revoked
    And stored resume objects are queued for deletion

  Scenario: Reject incorrect deletion confirmation
    When I submit incorrect account confirmation
    Then my account remains available
    And a generic confirmation error is shown

  Scenario: Cancel account deletion
    Given the account deletion dialog is open
    When I choose to keep my account
    Then the dialog closes
    And my account remains available
