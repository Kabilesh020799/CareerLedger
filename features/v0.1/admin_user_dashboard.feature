@v0.1 @api @ui @admin
Feature: Review user accounts as an administrator
  As an authorized administrator
  I want to review account summaries
  So that I can understand account adoption without opening private user data

  Scenario: List account summaries
    Given my application login email is configured as an administrator
    When I open the user account dashboard
    Then I should see aggregate account totals
    And I should see paginated user identity, verification, authentication, signup, application, workspace, and Email sync details
    And I should not see credentials, sessions, tokens, or private application content

  Scenario: Search account summaries
    Given I am viewing the user account dashboard
    When I search by a user's name, username, or email
    Then I should see only matching paginated account summaries

  Scenario: Reject a regular account
    Given my application login email is not configured as an administrator
    When I request the user account dashboard or its API
    Then the administrator navigation should not be shown
    And the API should reject the request without returning account metadata

  Scenario: Use the first demo account as the default administrator
    Given no administrator account emails are configured
    And a demo identity is configured through the environment
    When the first configured demo account requests account summaries
    Then the administrator dashboard should be available
    And another signed-in account should still be rejected

  Scenario: Prevent public creation of administrator accounts
    Given an email is reserved for administrator access
    When a visitor tries to sign up with that email using password or Google authentication
    Then the application should not create the administrator account
    And the response should not reveal whether the email is administrator-reserved

  Scenario: Edit another account's details
    Given I am viewing the user account dashboard as an administrator
    When I edit a user's name, username, or email and save the changes
    Then the account summary should show the updated details
    And the user's applications and workspace access should be unchanged

  Scenario: Reject a username or email already used by another account
    Given I am editing a user's account as an administrator
    When I save a username or email that another account already uses
    Then I should see that the username or email is already in use
    And the account should keep its previous details

  Scenario: Set a new password for another account
    Given I am viewing the user account dashboard as an administrator
    When I set a new password for a user's account
    Then the user should be able to sign in with the new password
    And the user's existing sessions should end
    And any outstanding password reset links for that account should stop working

  Scenario: Reject an administrator password that does not meet the signup policy
    Given I am setting a password for a user's account as an administrator
    When I submit a password that does not meet the signup password policy or does not match its confirmation
    Then I should see the password requirements
    And the user's password should not change

  Scenario: Turn Email sync on for one account
    Given I am viewing the user account dashboard as an administrator
    When I turn Email sync on for a user's account
    Then that account should be allowed to connect Gmail and run synchronization
    And other accounts should keep their own Email sync setting

  Scenario: Turn Email sync off for an account
    Given a user's account has Email sync enabled and automatic synchronization turned on
    When I turn Email sync off for that account
    Then that account should no longer be able to connect Gmail or run synchronization
    And its automatic synchronization should be turned off

  Scenario: Reject Email sync changes from a regular account
    Given my application login email is not configured as an administrator
    When I request to change Email sync access for an account through the API
    Then the API should reject the request without changing the account

  Scenario: Reject account changes from a regular account
    Given my application login email is not configured as an administrator
    When I request to edit an account or set its password through the API
    Then the API should reject the request without changing the account
