/// Forward migration: make the published service catalogue readable by customers
/// and manageable by authenticated Owners and Employees.
migrate((app) => {
  const employeeOrOwner = '@request.auth.id != "" && (@request.auth.role = "owner" || @request.auth.role = "employee")';

  for (const name of ["service_categories", "services"]) {
    let collection;
    try {
      collection = app.findCollectionByNameOrId(name);
    } catch (_) {
      throw new Error('FixKaro customer portal requires the "' + name + '" collection. Apply the core FixKaro data-model migration first.');
    }

    collection.listRule = 'isActive = true || ' + employeeOrOwner;
    collection.viewRule = 'isActive = true || ' + employeeOrOwner;
    collection.createRule = employeeOrOwner;
    collection.updateRule = employeeOrOwner;
    collection.deleteRule = employeeOrOwner;

    if (name === "services") {
      try {
        const photo = collection.fields.getByName("photo");
        photo.required = true;
      } catch (_) {
        throw new Error('The services collection must contain a photo field before enabling the customer portal.');
      }
    }
    app.save(collection);
  }
}, (app) => {
  // Intentionally non-destructive. Restore prior collection rules manually
  // from a verified backup if this migration must be reversed.
});
